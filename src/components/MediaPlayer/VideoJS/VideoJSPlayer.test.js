import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ErrorBoundary } from 'react-error-boundary';
import MediaPlayer from '@Components/MediaPlayer/MediaPlayer';
import { buildWaveformBinary, manifestState, withManifestAndPlayerProvider } from '@Services/testing-helpers';
import * as authService from '@Services/auth-service';
import videoManifest from '@TestData/lunchroom-manners';
import playlistManifest from '@TestData/playlist';
import singleCanvasManifest from '@TestData/single-canvas';
import authManifest from '@TestData/auth-manifest';
import waveformManifest from '@TestData/waveform-example';
import multiSourceManifest from '@TestData/multi-source-manifest';
import { crossRangeWithSwitchBack } from '@TestData/multi-part-ranges';
import sequenceManifest from '@TestData/sequence-range';

// Mock 'requestLogout' from auth-service module
jest.mock('@Services/auth-service', () => ({
  ...jest.requireActual('@Services/auth-service'),
  requestLogout: jest.fn(),
}));

describe('VideoJSPlayer component', () => {
  const MANIFEST_URL = 'https://example.com/manifest/lunchroom_manners';
  const CANVAS_URL = 'https://example.com/manifest/lunchroom_manners/canvas/1';
  const CANVAS_URL_2 = 'https://example.com/manifest/lunchroom_manners/canvas/2';
  let originalError, originalLogger, originalWarn;
  let playMock;

  beforeEach(() => {
    originalError = console.error;
    console.error = jest.fn();
    originalLogger = console.log;
    console.log = jest.fn();
    originalWarn = console.warn;
    console.warn = jest.fn();

    localStorage.clear();
    // Mock HTMLMediaElement methods used by Video.js to prevent errors during testing
    HTMLMediaElement.prototype.canPlayType = jest.fn(() => 'maybe');
    HTMLMediaElement.prototype.load = jest.fn();
    playMock = jest.fn(() => Promise.resolve());
    HTMLMediaElement.prototype.play = jest.fn(() => playMock());
  });

  afterEach(() => {
    console.error = originalError;
    console.log = originalLogger;
    console.warn = originalWarn;
    jest.restoreAllMocks();
  });

  // Helper function to render the MediaPlayer with necessary context providers and props
  const renderPlayer = async ({ manifest, canvasIndex, manifestOverrides = {}, playerOverrides = {}, props = {} }) => {
    const PlayerWithManifest = withManifestAndPlayerProvider(MediaPlayer, {
      initialManifestState: { ...manifestState(manifest, canvasIndex), ...manifestOverrides },
      initialPlayerState: { ...playerOverrides, searchMarkers: [] },
      ...props,
    });
    await act(async () => render(
      <ErrorBoundary>
        <PlayerWithManifest />
      </ErrorBoundary>
    ));
  };

  // Helper function to trigger 'loadedmetadata' event on the video element
  const triggerLoadedMetadata = async (testid) => {
    await waitFor(() => {
      expect(screen.getAllByTestId(testid).length).toBeGreaterThan(0);
    });
    const player = screen.getAllByTestId(testid)[0].player;
    // Wait for player 'ready' to fire, i.e. player.canvasIndex is set
    await waitFor(() => {
      expect(player.canvasIndex).toBeDefined();
    });
    act(() => { player.trigger('loadedmetadata'); });
    return player;
  };

  describe('feature: resume playback modal', () => {
    // Helper function to render player with resume cache enabled
    const playerWithResumeCache = async ({
      manifest = videoManifest, canvasIndex = 0, manifestOverrides = {},
      props = { resumeCache: { enable: true } } } = {}) => {
      await renderPlayer({ manifest, canvasIndex, manifestOverrides, props });
      await triggerLoadedMetadata('videojs-video-element');
    };

    describe('doesn\'t render', () => {
      test('with default props', async () => {
        // Insert a saved playback position at 120s for the Canvas into localStorage cache
        localStorage.setItem(
          'playbackPositions',
          JSON.stringify([{ key: MANIFEST_URL, value: { canvasURL: CANVAS_URL, time: 120, savedAt: Date.now() } }])
        );

        // Override the helper function's props to mimic the default props where resumeCache is disabled
        await playerWithResumeCache({ props: { resumeCache: { enable: false } } });

        await waitFor(() => {
          expect(screen.queryByTestId('resume-playback-modal')).not.toBeInTheDocument();
        });
      });

      test('for a playlist', async () => {
        /* Insert a saved playback position at 10s for the playlist Manifest into localStorage cache.
        IRL this would not be saved since playlist context is avoided, but this is to ensure the resume modal is not. */
        localStorage.setItem(
          'playbackPositions',
          JSON.stringify([{ key: 'http://example.com/playlists/1', value: { canvasURL: 'http://example.com/playlists/1/canvas/3', time: 10, savedAt: Date.now() } }])
        );

        await playerWithResumeCache({ manifest: playlistManifest, canvasIndex: 2, manifestOverrides: { playlist: { isPlaylist: true } } });

        await waitFor(() => {
          expect(screen.queryByTestId('resume-playback-modal')).not.toBeInTheDocument();
        });
      });

      test('when a saved playback position doesn\'t exist', async () => {
        await playerWithResumeCache();
        // Wait for modal to render
        await act(async () => new Promise((r) => setTimeout(r, 50)));
        expect(screen.queryByTestId('resume-playback-modal')).not.toBeInTheDocument();
      });

      describe('when the saved playback position < 5 secs', () => {
        test('within the first Canvas', async () => {
          // Saved position is on the first Canvas
          localStorage.setItem(
            'playbackPositions',
            JSON.stringify([
              { key: MANIFEST_URL, value: { canvasURL: CANVAS_URL, time: 4, savedAt: Date.now() } }
            ])
          );
          await playerWithResumeCache();

          // Give time for modal to render
          await act(async () => new Promise((r) => setTimeout(r, 50)));
          expect(screen.queryByTestId('resume-playback-modal')).not.toBeInTheDocument();
        });

        test('within the second Canvas', async () => {
          // Saved position is on the second Canvas
          localStorage.setItem(
            'playbackPositions',
            JSON.stringify([
              { key: MANIFEST_URL, value: { canvasURL: CANVAS_URL_2, time: 4, savedAt: Date.now() } }
            ])
          );
          await playerWithResumeCache();

          // Give time for modal to render
          await act(async () => new Promise((r) => setTimeout(r, 50)));
          expect(screen.queryByTestId('resume-playback-modal')).not.toBeInTheDocument();
          expect(screen.queryAllByTestId('videojs-video-element').length).toBeGreaterThan(0);

          // Switches the Canvas without showing the modal
          expect(screen.getAllByTestId('videojs-video-element')[0]).toHaveAttribute('data-canvasindex', '1');
        });
      });

      test('when the saved playback position is in the last 5 secs of the last Canvas', async () => {
        // Saved position is within the last 5 seconds in the second Canvas
        localStorage.setItem(
          'playbackPositions',
          JSON.stringify([
            { key: MANIFEST_URL, value: { canvasURL: CANVAS_URL_2, time: 659.56, savedAt: Date.now() } }
          ])
        );
        await playerWithResumeCache();

        // Give time for modal to render
        await act(async () => new Promise((r) => setTimeout(r, 50)));
        expect(screen.queryByTestId('resume-playback-modal')).not.toBeInTheDocument();
        expect(screen.queryAllByTestId('videojs-video-element').length).toBeGreaterThan(0);

        // Switches the Canvas without showing the modal
        expect(screen.getAllByTestId('videojs-video-element')[0]).toHaveAttribute('data-canvasindex', '1');
      });

      test('when the saved playback position is near-start in a mid-Manifest Canvas', async () => {
        localStorage.setItem(
          'playbackPositions',
          JSON.stringify([
            { key: MANIFEST_URL, value: { canvasURL: CANVAS_URL_2, time: 2.5, savedAt: Date.now() } }
          ])
        );
        await playerWithResumeCache();

        // Switches to the saved Canvas without showing the modal
        await waitFor(() => {
          expect(screen.getAllByTestId('videojs-video-element')[0]).toHaveAttribute('data-canvasindex', '1');
        });

        expect(screen.queryByTestId('resume-playback-modal')).not.toBeInTheDocument();
        const playbackPositions = JSON.parse(localStorage.getItem('playbackPositions'));
        expect(playbackPositions[0].value).toMatchObject({ canvasURL: CANVAS_URL_2, time: 2.5 });
      });
    });

    describe('renders', () => {
      describe('for the first Canvas', () => {
        beforeEach(async () => {
          // Insert a saved playback position at 120s for the Canvas into localStorage cache
          localStorage.setItem(
            'playbackPositions',
            JSON.stringify([{ key: MANIFEST_URL, value: { canvasURL: CANVAS_URL, time: 120, savedAt: Date.now() } }])
          );

          await playerWithResumeCache();
        });

        test('on \'loadedmetadata\' event', async () => {
          await waitFor(() => {
            expect(screen.queryByTestId('resume-playback-modal')).toBeInTheDocument();
          });
        });

        test('with the saved timestamp info', async () => {
          await waitFor(() => {
            expect(screen.queryByTestId('resume-playback-modal')).toBeInTheDocument();
          });
          expect(screen.getByText(/Resume playback from 02:00?/i)).toBeInTheDocument();
        });

        test('with action buttons', async () => {
          await waitFor(() => {
            expect(screen.queryByTestId('resume-playback-modal')).toBeInTheDocument();
          });
          expect(screen.getByText('Yes')).toBeInTheDocument();
          expect(screen.getByText('No, start from beginning')).toBeInTheDocument();
        });

        describe('and clicking \'Yes\'', () => {
          test('closes the modal and play media', async () => {
            await waitFor(() => {
              expect(screen.queryByTestId('resume-playback-modal')).toBeInTheDocument();
            });
            act(() => { fireEvent.click(screen.getByText('Yes')); });
            await waitFor(() => {
              expect(screen.queryByTestId('resume-playback-modal')).toHaveClass('vjs-hidden');
              expect(playMock).toHaveBeenCalled();
            });
          });

          test('clears the saved playback position from localStorage', async () => {
            await waitFor(() => {
              expect(screen.queryByTestId('resume-playback-modal')).toBeInTheDocument();
            });
            act(() => { fireEvent.click(screen.getByText('Yes')); });
            await waitFor(() => {
              const cache = JSON.parse(localStorage.getItem('playbackPositions'));
              expect(cache.find((e) => e.key === MANIFEST_URL)).toBeUndefined();
            });
          });
        });

        describe('and clicking \'No, start from beginning\'', () => {
          test('closes the modal and play media', async () => {
            await waitFor(() => {
              expect(screen.queryByTestId('resume-playback-modal')).toBeInTheDocument();
            });
            act(() => { fireEvent.click(screen.getByText('No, start from beginning')); });
            await waitFor(() => {
              expect(screen.queryByTestId('resume-playback-modal')).toHaveClass('vjs-hidden');
              expect(playMock).toHaveBeenCalled();
            });
          });


          test('clears the saved playback position from localStorage', async () => {
            await waitFor(() => {
              expect(screen.queryByTestId('resume-playback-modal')).toBeInTheDocument();
            });
            act(() => { fireEvent.click(screen.getByText('No, start from beginning')); });
            await waitFor(() => {
              const cache = JSON.parse(localStorage.getItem('playbackPositions'));
              expect(cache.find((e) => e.key === MANIFEST_URL)).toBeUndefined();
            });
          });
        });
      });

      describe('for a mid-Manifest Canvas', () => {
        beforeEach(async () => {
          // Saved position is on the second Canvas
          localStorage.setItem(
            'playbackPositions',
            JSON.stringify([
              { key: MANIFEST_URL, value: { canvasURL: CANVAS_URL_2, time: 45, savedAt: Date.now() } }
            ])
          );
          // Simulate post-switch state, player is now on Canvas 1
          await playerWithResumeCache({ canvasIndex: 1 });
        });

        test('on \'loadedmetadata\' event', async () => {
          await waitFor(() => {
            expect(screen.queryByTestId('resume-playback-modal')).toBeInTheDocument();
          });
        });

        test('with the saved timestamp info', async () => {
          await waitFor(() => {
            expect(screen.queryByTestId('resume-playback-modal')).toBeInTheDocument();
          });
          expect(screen.getByText(/Resume playback from 00:45?/i)).toBeInTheDocument();
        });

        test('with action buttons', async () => {
          await waitFor(() => {
            expect(screen.queryByTestId('resume-playback-modal')).toBeInTheDocument();
          });
          expect(screen.getByText('Yes')).toBeInTheDocument();
          expect(screen.getByText('No, start from beginning')).toBeInTheDocument();
        });
      });
    });

    describe('with a "startCanvasId" pointing to 2nd Canvas', () => {
      describe('doesn\'t render the resume modal when a saved playback position in', () => {
        test('the first Canvas, doesn\'t show resume modal', async () => {
          // 'startCanvasId' points to second Canvas, but saved position is on first Canvas
          localStorage.setItem(
            'playbackPositions',
            JSON.stringify([
              { key: MANIFEST_URL, value: { canvasURL: CANVAS_URL, time: 30, savedAt: Date.now() } }
            ])
          );
          await playerWithResumeCache({
            manifestOverrides: { customStart: { startIndex: 1, startTime: 0 } }
          });

          await act(async () => new Promise((r) => setTimeout(r, 50)));
          expect(screen.queryByTestId('resume-playback-modal')).not.toBeInTheDocument();
        });

        test('a mid-Manifest, non-startCanvasId Canvas, doesn\'t show resume modal', async () => {
          const CANVAS_URL_3 = 'https://example.com/manifest/lunchroom_manners/canvas/3';
          // 'startCanvasId' points to second Canvas, but saved position is on the third Canvas
          localStorage.setItem(
            'playbackPositions',
            JSON.stringify([
              { key: MANIFEST_URL, value: { canvasURL: CANVAS_URL_3, time: 90, savedAt: Date.now() } }
            ])
          );
          await playerWithResumeCache({
            manifestOverrides: { customStart: { startIndex: 1, startTime: 0 } }
          });
          await act(async () => new Promise((r) => setTimeout(r, 50)));
          expect(screen.queryByTestId('resume-playback-modal')).not.toBeInTheDocument();
        });
      });

      describe('renders when a saved playback position in the same Canvas', () => {
        beforeEach(async () => {
          // Seed with one manifest entry pointing to the second Canvas at 60s
          localStorage.setItem(
            'playbackPositions',
            JSON.stringify([
              { key: MANIFEST_URL, value: { canvasURL: CANVAS_URL_2, time: 60, savedAt: Date.now() } }
            ])
          );
          // Load the page already on the second Canvas to simulate post-switch Canvas state
          await playerWithResumeCache({ canvasIndex: 1, manifestOverrides: { customStart: { startIndex: 1, startTime: 0 } } });
        });

        test('successfully', async () => {
          await waitFor(() => {
            expect(screen.queryByTestId('resume-playback-modal')).toBeInTheDocument();
            expect(screen.getByText(/Resume playback from 01:00?/i)).toBeInTheDocument();
            expect(screen.queryByTestId('videojs-next-button')).toBeInTheDocument();
            expect(screen.queryByTestId('videojs-previous-button')).toBeInTheDocument();
          });
        });

        test('and doesn\'t persist resume modal after Canvas switch', async () => {
          act(() => { fireEvent.click(screen.getByText('No, start from beginning')); });

          await waitFor(() => {
            expect(screen.queryByTestId('resume-playback-modal')).toHaveClass('vjs-hidden');
            expect(playMock).toHaveBeenCalled();
          });

          act(() => { fireEvent.click(screen.getByTestId('videojs-previous-button')); });

          await waitFor(() => {
            expect(screen.queryByTestId('resume-playback-modal')).not.toBeInTheDocument();
          });
        });
      });
    });

    test('with a "startCanvasTime", doesn\'t render resume modal for a saved playback position', async () => {
      localStorage.setItem(
        'playbackPositions',
        JSON.stringify([{ key: MANIFEST_URL, value: { canvasURL: CANVAS_URL, time: 120, savedAt: Date.now() } }])
      );
      // Load the page with a custom start time
      await playerWithResumeCache({ manifestOverrides: { customStart: { startIndex: 0, startTime: 30 } } });

      await act(async () => new Promise((r) => setTimeout(r, 50)));
      expect(screen.queryByTestId('resume-playback-modal')).not.toBeInTheDocument();
    });
  });

  describe('feature: error modal', () => {
    let player;

    describe('when all sources of a single-source Canvas fail', () => {
      beforeEach(async () => {
        await renderPlayer({ manifest: singleCanvasManifest, canvasIndex: 0 });
        player = await triggerLoadedMetadata('videojs-video-element');
        // Mark the source as failed to trigger error modal
        player.failedSources = player.currentSources().map((s) => s.src);
        // Fire the 'error' event by setting player.error(err)
        act(() => { player.error({ code: 2, message: 'network error' }); });
      });

      test('renders the error display modal', async () => {
        await waitFor(() => {
          expect(screen.queryByTestId('error-display-modal')).toBeInTheDocument();
        });
      });

      test('renders the error display modal with the unavailable sources message', async () => {
        await waitFor(() => {
          expect(screen.queryByTestId('error-display-modal')).toBeInTheDocument();
        });
        expect(screen.getByText(
          'None of the available sources could be loaded. Please try again later or contact support for help.'
        )).toBeInTheDocument();
      });
    });

    describe('when all multi-source segments of a Canvas fail', () => {
      beforeEach(async () => {
        await renderPlayer({ manifest: singleCanvasManifest, canvasIndex: 0 });
        player = await triggerLoadedMetadata('videojs-video-element');
        // Set player.targets to simulate a multi-source Canvas
        player.targets = [
          { start: 0, end: 330, altStart: 0, duration: 330 },
          { start: 330, end: 660, altStart: 330, duration: 330 },
        ];
        player.srcIndex = 0;
        // Mark both segment indices as already failed to trigger error modal
        player.failedSourceIndices = [0, 1];
        act(() => { player.error({ code: 2, message: 'network error' }); });
      });

      test('renders the error display modal', async () => {
        await waitFor(() => {
          expect(screen.queryByTestId('error-display-modal')).toBeInTheDocument();
        });
      });

      test('renders the error display modal with the all segments failed message', async () => {
        await waitFor(() => {
          expect(screen.queryByTestId('error-display-modal')).toBeInTheDocument();
        });
        expect(
          screen.getByText(/All video segments in this item are currently unavailable/i)
        ).toBeInTheDocument();
      });
    });

    describe('when a CORS error exhausts HLS playlist retries', () => {
      test('renders the error display modal with the default message', async () => {
        await renderPlayer({ manifest: singleCanvasManifest, canvasIndex: 0 });
        const player = await triggerLoadedMetadata('videojs-video-element');
        const mockVHSTech = {
          vhs: {
            playlistController_: {
              mainPlaylistLoader_: {
                main: { playlists: [{ playlistErrors_: 1 }] },
              },
            },
          },
          on: jest.fn(),
          off: jest.fn(),
        };

        // Simulate HLS retry errors in vhs' playlist controller
        jest.spyOn(player, 'tech').mockReturnValue(mockVHSTech);
        // Trigger 'loadstart' to set up the 'retryplaylist' event listener
        act(() => { player.trigger('loadstart'); });
        const retryCall = mockVHSTech.on.mock.calls.find(([evt]) => evt === 'retryplaylist');
        act(() => { retryCall[1](); });

        await waitFor(() => {
          expect(screen.queryByTestId('error-display-modal')).toBeInTheDocument();
        });
        expect(screen.getByText(
          'This item may require special access. Please contact support for assistance.'
        )).toBeInTheDocument();
      });
    });
  });

  describe('feature: IIIF Auth 2.0 request authorization', () => {
    // Simulate VHS calling all registered onRequest hooks with a request options object
    const mockVHSTech = () => ({ vhs: { xhr: { onRequest: jest.fn() } } });

    test('registers the vhs.onRequest hook and adds "Authorization" header when a token is present', async () => {
      await renderPlayer({
        manifest: singleCanvasManifest,
        manifestOverrides: { auth: { token: 'valid-token', status: 'authorized' } },
      });
      const player = await triggerLoadedMetadata('videojs-video-element');

      const tech = mockVHSTech();
      jest.spyOn(player, 'tech').mockReturnValue(tech);
      act(() => { player.trigger('xhr-hooks-ready'); });

      expect(tech.vhs.xhr.onRequest).toHaveBeenCalledTimes(1);
      const registeredHook = tech.vhs.xhr.onRequest.mock.calls[0][0];
      const options = registeredHook({ uri: 'https://example.com/stream/auto.m3u8' });
      expect(options.headers.Authorization).toBe('Bearer valid-token');
    });

    test('does not add the Authorization header when no token is present', async () => {
      await renderPlayer({ manifest: singleCanvasManifest });
      const player = await triggerLoadedMetadata('videojs-video-element');

      const tech = mockVHSTech();
      jest.spyOn(player, 'tech').mockReturnValue(tech);
      act(() => { player.trigger('xhr-hooks-ready'); });

      const registeredHook = tech.vhs.xhr.onRequest.mock.calls[0][0];
      const options = registeredHook({ uri: 'https://example.com/stream/auto.m3u8' });
      expect(options.headers?.Authorization).toBeUndefined();
    });
  });

  describe('feature: quality selection fallback', () => {
    const HIGH_SRC = 'https://example.com/manifest/high/lunchroom_manners_1024kb.mp4';
    const MED_SRC = 'https://example.com/manifest/medium/lunchroom_manners_512kb.mp4';

    // Helper function to set up the player for testing quality selection fallback logic
    const setupPlayerInFallbackState = async ({ isPlaying = false } = {}) => {
      await renderPlayer({ manifest: videoManifest, canvasIndex: 0 });
      await waitFor(() => {
        expect(screen.getAllByTestId('videojs-video-element').length).toBeGreaterThan(0);
      });
      const player = screen.getAllByTestId('videojs-video-element')[0].player;
      act(() => { player.trigger('loadedmetadata'); });

      // Setup player state for fallback logic
      player.failedSources = [];
      player.isFallingBack = false;
      player.currentSources = jest.fn(() => [
        { src: HIGH_SRC, type: 'video/mp4', label: 'High', selected: true },
        { src: MED_SRC, type: 'video/mp4', label: 'Medium', selected: false },
      ]);
      /* Stub,
      - player.error() - set default getter to return a code 4
      - player.currentTime() - default getter returns 0
      - player.paused() - default getter returns based on isPlaying arg
      - player.play() - stub to track play() calls without breaking    
      */
      player.error = jest.fn((code) => (code !== undefined ? undefined : { code: 4 }));
      player.currentTime = jest.fn((t) => (t !== undefined ? undefined : 0));
      player.play = jest.fn(() => Promise.resolve());
      player.paused = jest.fn(() => !isPlaying);

      // Trigger 'qualityRequested' to set wasPlayingRef.current initially
      act(() => {
        player.trigger('qualityRequested', { src: HIGH_SRC, label: 'High' });
      });

      return player;
    };

    test('resumes playback in seeked event when player was playing before fallback', async () => {
      const player = await setupPlayerInFallbackState({ isPlaying: true });

      act(() => { player.trigger('error'); });
      await act(async () => new Promise((r) => setTimeout(r, 150)));
      // Simulate quality-selector plugin 'seeked' event
      act(() => { player.trigger('seeked'); });

      expect(player.play).toHaveBeenCalled();
    });

    test('doesn\'t resume playback in seeked event when player was paused before fallback', async () => {
      const player = await setupPlayerInFallbackState({ isPlaying: false });

      act(() => { player.trigger('error'); });
      await act(async () => new Promise((r) => setTimeout(r, 150)));
      // Simulate quality-selector plugin 'seeked' event
      act(() => { player.trigger('seeked'); });

      expect(player.play).not.toHaveBeenCalled();
    });

    test('sets isFallingBack to false after the fallback loadedmetadata fires', async () => {
      const player = await setupPlayerInFallbackState();

      act(() => { player.trigger('error'); });
      await act(async () => new Promise((r) => setTimeout(r, 150)));

      expect(player.isFallingBack).toBe(true);
      act(() => { player.trigger('loadedmetadata'); });
      expect(player.isFallingBack).toBe(false);
    });
  });

  describe('feature: IIIF Auth logout UI', () => {
    describe('for video player', () => {
      test('when not authorized; doesn\'t render auth badge inside the player', async () => {
        await renderPlayer({
          manifest: authManifest,
          canvasIndex: 0,
          manifestOverrides: { auth: { token: null, status: 'idle' } },
        });
        /* No need to call triggerLoadedMetadata() to mimic the player events, as this instance doesn't
        create the VideoJS instance yet */

        expect(screen.getAllByTestId('videojs-video-element').length).toBeGreaterThan(0);
        expect(screen.queryByTestId('videojs-auth-menu')).not.toBeInTheDocument();
        expect(screen.queryByTestId('auth-badge')).not.toBeInTheDocument();
      });

      describe('when authorized', () => {
        let player;
        beforeEach(async () => {
          await renderPlayer({
            manifest: authManifest,
            canvasIndex: 0,
            manifestOverrides: { auth: { token: 'valid-token', status: 'authorized' } },
          });
          player = await triggerLoadedMetadata('videojs-video-element');
        });

        test('renders auth badge inside the player', async () => {
          expect(screen.getAllByTestId('videojs-video-element').length).toBeGreaterThan(0);
          expect(screen.getByTestId('auth-badge')).toBeInTheDocument();
        });

        test('doesn\'t render auth menu control in the control-bar', () => {
          expect(screen.getAllByTestId('videojs-video-element').length).toBeGreaterThan(0);
          expect(screen.queryByTestId('videojs-auth-menu')).not.toBeInTheDocument();
        });

        test('renders a logout button that calls "requestLogout" when clicked', async () => {
          expect(screen.getByTestId('auth-badge')).toBeInTheDocument();

          // Open the auth menu and click log out button
          fireEvent.click(screen.getByTestId('auth-badge'));
          fireEvent.click(screen.getByTestId('auth-badge-logout-button'));

          expect(authService.requestLogout).toHaveBeenCalledWith('http://example.com/auth/logout');
        });

        test('disables player and restores aspect-ratio on logout', async () => {
          const aspectRatioSpy = jest.spyOn(player, 'aspectRatio');

          // Open the auth menu and click log out button
          fireEvent.click(screen.getByTestId('auth-badge'));
          fireEvent.click(screen.getByTestId('auth-badge-logout-button'));

          expect(player.hasClass('vjs-audio-only-mode')).toBeFalsy();
          expect(aspectRatioSpy).toHaveBeenCalledWith('16:9');
          expect(player.hasClass('vjs-disabled')).toBe(true);
        });

        test('hides the auth badge on player "userinactive" event', () => {
          const badgeContainer = screen.getByTestId('auth-badge').closest('.ramp--auth-overlay__badge-container');
          expect(badgeContainer).not.toHaveClass('hidden');

          act(() => { player.trigger('userinactive'); });
          expect(badgeContainer).toHaveClass('hidden');
        });

        test('shows the auth badge again on player "useractive" event', () => {
          // Setup: hide the auth badge first
          act(() => { player.trigger('userinactive'); });
          const badgeContainer = screen.getByTestId('auth-badge').closest('.ramp--auth-overlay__badge-container');
          expect(badgeContainer).toHaveClass('hidden');

          // Simulate user activity
          act(() => { player.trigger('useractive'); });

          expect(badgeContainer).not.toHaveClass('hidden');
        });

        test('closes open logout menu on player "userinactive" event', () => {
          // Setup: open the auth badge menu
          fireEvent.click(screen.getByTestId('auth-badge'));
          expect(screen.getByTestId('auth-badge-menu')).toBeInTheDocument();

          // Simulate user inactivity
          act(() => { player.trigger('userinactive'); });

          expect(screen.queryByTestId('auth-badge-menu')).not.toBeInTheDocument();
        });

        test('triggers "reportUserActivity" when the badge receives focus while hidden', () => {
          const reportUserActivitySpy = jest.spyOn(player, 'reportUserActivity');
          // Setup: hide the auth badge first
          act(() => { player.trigger('userinactive'); });

          // Simulate focus event on the auth badge
          act(() => { screen.getByTestId('auth-badge').focus(); });
          expect(reportUserActivitySpy).toHaveBeenCalled();
        });
      });
    });

    describe('for audio player', () => {
      test('when not authorized; doesn\'t render auth menu control in the control-bar', async () => {
        await renderPlayer({
          manifest: authManifest,
          canvasIndex: 2,
          manifestOverrides: { auth: { token: null, status: 'idle' } },
        });
        /* No need to call triggerLoadedMetadata() to mimic the player events, as this instance doesn't
        create the VideoJS instance yet */

        expect(screen.getAllByTestId('videojs-audio-element').length).toBeGreaterThan(0);
        expect(screen.queryByTestId('videojs-auth-menu')).not.toBeInTheDocument();
        expect(screen.queryByTestId('auth-badge')).not.toBeInTheDocument();
      });

      describe('when authorized', () => {
        let player;
        beforeEach(async () => {
          await renderPlayer({
            manifest: authManifest,
            canvasIndex: 2,
            manifestOverrides: { auth: { token: 'valid-token', status: 'authorized' } },
          });
          player = await triggerLoadedMetadata('videojs-audio-element');
        });

        test('renders auth menu control in the control-bar', async () => {
          expect(screen.getAllByTestId('videojs-audio-element').length).toBeGreaterThan(0);
          expect(screen.getByTestId('videojs-auth-menu')).toBeInTheDocument();
        });

        test('doesn\'t render auth badge', async () => {
          expect(screen.getAllByTestId('videojs-audio-element').length).toBeGreaterThan(0);
          expect(screen.queryByTestId('auth-badge')).not.toBeInTheDocument();
        });

        test('renders a logout button that calls "requestLogout" when clicked', async () => {
          expect(screen.getByTestId('videojs-auth-menu')).toBeInTheDocument();

          // Open auth menu and click log out button
          fireEvent.click(screen.getByTestId('videojs-auth-menu'));
          fireEvent.click(screen.getByTestId('videojs-auth-logout-button'));

          expect(authService.requestLogout).toHaveBeenCalledWith('http://example.com/auth/logout');
        });

        test('disables player and restores aspect-ratio on logout', async () => {
          const aspectRatioSpy = jest.spyOn(player, 'aspectRatio');

          // Open auth menu and click log out button
          fireEvent.click(screen.getByTestId('videojs-auth-menu'));
          fireEvent.click(screen.getByTestId('videojs-auth-logout-button'));

          expect(player.hasClass('vjs-audio-only-mode')).toBeFalsy();
          expect(aspectRatioSpy).toHaveBeenCalledWith('16:9');
          expect(player.hasClass('vjs-disabled')).toBe(true);
        });
      });
    });
  });

  describe('feature: waveform display', () => {
    // Jest does not support the ResizeObserver API so mock it here to allow tests to run.
    const ResizeObserver = jest.fn().mockImplementation(() => ({
      disconnect: jest.fn(),
      observe: jest.fn(),
      unobserve: jest.fn(),
    }));
    window.ResizeObserver = ResizeObserver;

    const waveformRef = { current: document.createElement('div') };
    const resumeModalRef = { current: document.createElement('div') };
    const props = { resumeModalRef, waveformRef };

    const mockWaveformJSONFetch = () => {
      jest.spyOn(global, 'fetch').mockImplementation(() => {
        return Promise.resolve({
          ok: true,
          json: jest.fn().mockResolvedValueOnce({
            version: 2, channels: 1, sample_rate: 44100, samples_per_pixel: 512,
            bits: 8, length: 2, data: [0, 10, -5, 8],
          }),
        });
      });
    };

    const mockWaveformBinFetch = () => {
      jest.spyOn(global, 'fetch').mockImplementation(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          headers: { 'Content-Type': 'application/octet-stream' },
          arrayBuffer: () => Promise.resolve(buildWaveformBinary([0, 10, -5, 8]))
        })
      );
    };

    describe('doesn\'t add waveform toggle button or panel', () => {
      test('when the Canvas has no waveform resource', async () => {
        await renderPlayer({ manifest: videoManifest, canvasIndex: 0, ...props });

        expect(screen.queryByTestId('videojs-waveform-button')).not.toBeInTheDocument();
        expect(screen.queryByTestId('videojs-waveform-panel')).not.toBeInTheDocument();
      });

      test('when "showWaveform" prop is turned off (default)', async () => {
        await renderPlayer({ manifest: waveformManifest, canvasIndex: 0 });

        expect(screen.queryByTestId('videojs-waveform-button')).not.toBeInTheDocument();
        expect(screen.queryByTestId('videojs-waveform-panel')).not.toBeInTheDocument();
      });

      test('when the waveform resource fetch fails', async () => {
        const fetchSpy = jest.spyOn(global, 'fetch')
          .mockRejectedValueOnce(new Error('Network error'));

        await renderPlayer({
          manifest: waveformManifest, canvasIndex: 0,
          props: { ...props, showWaveform: true },
        });

        expect(fetchSpy).toHaveBeenCalledWith('http://example.com/waveform.json', expect.anything());
        expect(console.error).toHaveBeenCalled();

        // The panel is added to the DOM because the waveform resource is present in Canvas
        expect(screen.queryByTestId('videojs-waveform-panel')).toBeInTheDocument();
        // Waveform toggle button is not added to the control-bar
        expect(screen.queryByTestId('videojs-waveform-button')).not.toBeInTheDocument();
      });

      test('when the waveform resource is not a waveform', async () => {
        const fetchSpy = jest.spyOn(global, 'fetch');

        /* The 4th Canvas in this Manifest has a .xml with format 'text/xml' attached in 'seeAlso',
        which is not a valid waveform format. Therefore, it gets filtered out during parsing. */
        await renderPlayer({
          manifest: waveformManifest, canvasIndex: 3,
          props: { ...props, showWaveform: true },
        });

        expect(fetchSpy).not.toHaveBeenCalled();

        expect(screen.queryByTestId('videojs-waveform-panel')).not.toBeInTheDocument();
        expect(screen.queryByTestId('videojs-waveform-button')).not.toBeInTheDocument();
      });
    });

    describe('adds waveform toggle and panel', () => {
      test('when a waveform resource is present', async () => {
        jest.spyOn(global, 'fetch').mockImplementation(() => {
          return Promise.resolve({
            ok: true,
            json: jest.fn().mockResolvedValueOnce({
              version: 2, channels: 1, sample_rate: 44100, samples_per_pixel: 512,
              bits: 8, length: 2, data: [0, 10, -5, 8],
            }),
          });
        });

        await renderPlayer({
          manifest: waveformManifest, canvasIndex: 0,
          props: { ...props, showWaveform: true }
        });

        expect(screen.queryByTestId('videojs-waveform-panel')).toBeInTheDocument();
        expect(screen.queryByTestId('videojs-waveform-button')).toBeInTheDocument();
      });

      test('with a waveform visualization as pixels in a canvas for a waveform dataset', async () => {
        jest.spyOn(global, 'fetch').mockImplementation(() => {
          return Promise.resolve({
            ok: true,
            json: jest.fn().mockResolvedValueOnce({
              version: 2, channels: 1, sample_rate: 44100, samples_per_pixel: 512,
              bits: 8, length: 2, data: [0, 10, -5, 8],
            }),
          });
        });

        await renderPlayer({
          manifest: waveformManifest, canvasIndex: 0, props: { ...props, showWaveform: true },
        });

        expect(screen.queryByTestId('videojs-waveform-panel')).toBeInTheDocument();
        const panel = screen.getByTestId('videojs-waveform-panel');
        expect(panel).toBeInTheDocument();
        expect(panel.querySelector('canvas.vjs-waveform-canvas')).toBeInTheDocument();
      });

      test('with a waveform visualization as an image for a waveform image', async () => {
        await renderPlayer({
          manifest: waveformManifest, canvasIndex: 1,
          props: { ...props, showWaveform: true },
        });

        expect(screen.queryByTestId('videojs-waveform-panel')).toBeInTheDocument();
        const panel = screen.getByTestId('videojs-waveform-panel');
        expect(panel.style.backgroundImage).toContain('http://example.com/waveform.jpg');
        expect(panel.querySelector('canvas.vjs-waveform-canvas')).not.toBeInTheDocument();
      });
    });

    test('toggles waveform panel visibility', async () => {
      mockWaveformJSONFetch();
      await renderPlayer({
        manifest: waveformManifest, canvasIndex: 0,
        props: { ...props, showWaveform: true },
      });

      const panel = await screen.findByTestId('videojs-waveform-panel');
      expect(panel).toHaveClass('hidden');

      const toggleButton = screen.getByTestId('videojs-waveform-button');
      fireEvent.click(toggleButton);
      expect(panel).not.toHaveClass('hidden');

      fireEvent.click(toggleButton);
      expect(panel).toHaveClass('hidden');
    });

    describe('on page load', () => {
      test('shows the panel for an audio Canvas without a saved playback position', async () => {
        mockWaveformBinFetch();

        await renderPlayer({
          manifest: waveformManifest, canvasIndex: 2,
          props: { ...props, showWaveform: true },
        });

        await screen.findByTestId('videojs-waveform-button');
        const panel = screen.getByTestId('videojs-waveform-panel');
        expect(panel).not.toHaveClass('hidden');
      });

      test('hides the panel for an audio Canvas with a saved playback position', async () => {
        mockWaveformJSONFetch();
        localStorage.setItem(
          'playbackPositions',
          JSON.stringify([{
            key: 'http://example.com/waveform-example/manifest.json',
            value: {
              canvasURL: 'http://example.com/waveform-example/canvas/1',
              time: 30, savedAt: Date.now(),
            },
          }])
        );

        await renderPlayer({
          manifest: waveformManifest, canvasIndex: 2,
          props: { ...props, showWaveform: true, resumeCache: { enable: true } },
        });

        await screen.findByTestId('videojs-waveform-button');
        const panel = screen.getByTestId('videojs-waveform-panel');
        expect(panel).toHaveClass('hidden');
      });

      test('hides the panel for a video Canvas regardless of saved playback position', async () => {
        mockWaveformJSONFetch();
        localStorage.setItem(
          'playbackPositions',
          JSON.stringify([{
            key: 'http://example.com/single-canvas-manifest/manifest.json',
            value: {
              canvasURL: 'http://example.com/single-canvas-manifest/canvas/1',
              time: 30,
              savedAt: Date.now(),
            },
          }])
        );

        await renderPlayer({
          manifest: waveformManifest, canvasIndex: 0,
          props: { ...props, showWaveform: true, resumeCache: { enable: true } },
        });

        await screen.findByTestId('videojs-waveform-button');
        const panel = screen.getByTestId('videojs-waveform-panel');
        expect(panel).toHaveClass('hidden');
      });
    });
  });

  describe('feature: track scrubber', () => {
    /* Simulates the pointer click event at a given pixel offset on the track scrubber's progress
    bar, which then invokes the VideoJSTrackScrubber component's 'handleSetProgress()' function.
    Each time the track scrubber's width is set to the corresponding track's duration to keep the
    pixel:second ratio 1:1 for easier calculation. */
    const clickTrackScrubberAt = (scrubber, offsetX, clientWidth = 7278.422) => {
      act(() => {
        scrubber.handleSetProgress({ offsetX, target: { clientWidth } });
      });
    };

    let currentTimeSpy, nextItemClickedSpy;
    const renderPlayerWithScrubber = async (manifest) => {
      await renderPlayer({
        manifest, canvasIndex: 0, manifestOverrides: { structures: { hasStructure: true } }
      });
      const player = await triggerLoadedMetadata('videojs-video-element');
      const scrubber = player.controlBar.getChild('videoJSTrackScrubber');
      act(() => { scrubber.handleTimeUpdate(); });

      currentTimeSpy = jest.spyOn(player, 'currentTime');
      nextItemClickedSpy = jest.fn();
      scrubber.options.nextItemClicked = nextItemClickedSpy;

      return { player, scrubber };
    };

    describe('with a single-source (regular) Canvas', () => {
      test('seeks the player to a calculated time for the first track starting at zero', async () => {
        const { scrubber } = await renderPlayerWithScrubber(singleCanvasManifest);
        clickTrackScrubberAt(scrubber, 300.34);

        expect(nextItemClickedSpy).not.toHaveBeenCalled();
        expect(currentTimeSpy).toHaveBeenCalledWith(300.34);
      });

      test('seeks the player to a calculated time relative to the offset of the current track', async () => {
        const { scrubber } = await renderPlayerWithScrubber(singleCanvasManifest);

        /* Set a track with a non-zero start time as the current track to test offset time calculation
        in progress handling. e.g. the second timespan in the example test Manifest which spans from
        302.05s to 3971.24s */
        const trackDuration = 3971.24 - 302.05;
        act(() => {
          scrubber.setCurrentTrack({
            time: 302.05, duration: trackDuration, text: 'Remainder of Atto Primo',
            key: 'http://example.com/single-canvas-manifest/range/4'
          });
        });

        /* Click at the same relative position (300.34s) as before within the track scrubber. Since
        the active track now starts at 302.05s, the resulting player time is offset by that track's start. */
        act(() => {
          clickTrackScrubberAt(scrubber, 300.34, trackDuration);
        });

        expect(nextItemClickedSpy).not.toHaveBeenCalled();
        expect(currentTimeSpy).toHaveBeenCalledWith(300.34 + 302.05);
      });

      test('displays the track scrubber for the Canvas duration when playhead is outside of defined timespans', async () => {
        const { scrubber } = await renderPlayerWithScrubber(singleCanvasManifest);

        /* Set the 'Complete media file' track as the current track. e.g. after the last timespan in
        the example test Manifest which ends at 7000.422s with a Canvas duration of 7278.422s. */
        act(() => {
          scrubber.setCurrentTrack({
            time: 0, duration: 7278.422, text: 'Complete media file', key: ''
          });
        });

        // Click at 7139.422s that is between 7000.422s and 7278.422s gap
        clickTrackScrubberAt(scrubber, 7139.422);

        expect(nextItemClickedSpy).not.toHaveBeenCalled();
        expect(currentTimeSpy).toHaveBeenCalledWith(7139.422);
      });
    });

    describe('with a multi-source Canvas', () => {
      test('seeks the player without switching source when clicked within the range of the current source', async () => {
        const { scrubber } = await renderPlayerWithScrubber(multiSourceManifest);
        // Click at <50% of the full 7278.422s Canvas => 2534.34s that falls within the current source in Canvas
        clickTrackScrubberAt(scrubber, 2534.34);

        expect(nextItemClickedSpy).not.toHaveBeenCalled();
        expect(currentTimeSpy).toHaveBeenCalledWith(2534.34);
      });

      test('switches the player source when clicked outside of the range of the current source', async () => {
        const { scrubber } = await renderPlayerWithScrubber(multiSourceManifest);

        // Click at >50% of the full 7278.422s Canvas => 4352.34s that falls in the second source in Canvas
        clickTrackScrubberAt(scrubber, 4352.34);

        // Switches to second source, offset 381.1s into that source (4352.34 - 3971.24 = 381.1s)
        expect(nextItemClickedSpy).toHaveBeenCalledWith(1, 381.1);
        // Seeks to the offset 381.1s within the second source
        expect(currentTimeSpy).toHaveBeenCalledWith(381.1);
      });
    });
  });

  describe('feature: saved playback position', () => {
    // Playhead time returned by the stubbed player.currentTime()
    let playerTime = 0;

    // Trigger a 'timeupdate' event at a given time, and wait out the throttle on 'timeupdate' handler
    const seekedAt = async (player, time) => {
      playerTime = time;
      act(() => { player.trigger('timeupdate'); });
      await act(async () => new Promise((r) => setTimeout(r, 20)));
    };

    // Helper function to render player with resume cache enabled
    const playerWithResumeCache = async ({
      manifest = videoManifest, canvasIndex = 0, savedCanvasURL = CANVAS_URL, manifestOverrides = {},
      props = { resumeCache: { enable: true } } } = {}) => {

      localStorage.setItem(
        'playbackPositions',
        JSON.stringify([{ key: MANIFEST_URL, value: { canvasURL: savedCanvasURL, time: 120, savedAt: Date.now() } }])
      );

      await renderPlayer({ manifest, canvasIndex, manifestOverrides, props });
      await triggerLoadedMetadata('videojs-video-element');

      const player = screen.getAllByTestId('videojs-video-element')[0].player;

      // Stub player.currentTime() as both a setter and a getter for the current time of the player
      playerTime = 0;
      player.currentTime = jest.fn((t) => {
        if (t === undefined) return playerTime;
        playerTime = t;
      });

      act(() => {
        // 'loadeddata' marks the player as ready and enables the 'timeupdate' handler
        player.trigger('loadeddata');
        // Initial load 'seeked', which enables the player without updating the cache
        player.trigger('seeked');
      });

      return player;
    };

    const getCacheEntry = () => JSON.parse(localStorage.getItem('playbackPositions'))
      .find((e) => e.key === MANIFEST_URL);

    describe('is updated when seeked to a time that is', () => {
      test('not near-start or near-end in the first Canvas', async () => {
        const player = await playerWithResumeCache();

        await seekedAt(player, 300);
        expect(getCacheEntry().value).toMatchObject({ canvasURL: CANVAS_URL, time: 300 });
      });

      test('in the last 5 seconds of a non-last Canvas in the Manifest', async () => {
        const player = await playerWithResumeCache();

        await seekedAt(player, 659.56);
        expect(getCacheEntry().value).toMatchObject({ canvasURL: CANVAS_URL, time: 659.56 });
      });

      test('in the first 5 seconds of a mid-Manifest Canvas', async () => {
        const player = await playerWithResumeCache({ canvasIndex: 1, savedCanvasURL: CANVAS_URL_2 });

        await seekedAt(player, 2);
        expect(getCacheEntry().value).toMatchObject({ canvasURL: CANVAS_URL_2, time: 2 });
      });
    });

    describe('is cleared when', () => {
      test('"No, start from beginning" on resume modal is clicked', async () => {
        await playerWithResumeCache();
        expect(screen.queryByText('No, start from beginning')).toBeInTheDocument();

        fireEvent.click(screen.getByText('No, start from beginning'));

        expect(getCacheEntry()).toBeUndefined();
      });

      test('seeked to zero', async () => {
        const player = await playerWithResumeCache();

        await seekedAt(player, 0);
        expect(getCacheEntry()).toBeUndefined();
      });

      test('seeked into the last 5 secs of the last Canvas', async () => {
        const player = await playerWithResumeCache({ canvasIndex: 1, savedCanvasURL: CANVAS_URL_2 });

        await seekedAt(player, 657);
        await waitFor(() => { expect(getCacheEntry()).toBeUndefined(); });
      });

      test('Replay button is clicked in the first Canvas', async () => {
        const player = await playerWithResumeCache();

        expect(screen.queryByTestId('videojs-previous-button')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId('videojs-previous-button'));

        expect(player.currentTime).toHaveBeenCalledWith(0);
        await waitFor(() => { expect(getCacheEntry()).toBeUndefined(); });
      });
    });
  });

  describe('feature: structure-only playback', () => {
    // Two timespans on Canvas 1 with a gap in-between
    const CANVAS_ID = 'https://example.com/manifest/lunchroom_manners/canvas/1';
    const canvasSegments = [
      { id: `${CANVAS_ID}#t=157,160`, label: 'Using Soap', canvasIndex: 1, isCanvas: false, canvasDuration: 660, times: { start: 157, end: 160 } },
      { id: `${CANVAS_ID}#t=301,308`, label: 'Rinsing Well', canvasIndex: 1, isCanvas: false, canvasDuration: 660, times: { start: 301, end: 308 } },
    ];
    // Alternating timespans between Canvas 1 & 2, followed by a timespan back on Canvas 1
    const CANVAS_ID_1 = 'http://example.com/multi-part-ranges/canvas/1';
    const CANVAS_ID_2 = 'http://example.com/multi-part-ranges/canvas/2';
    const altCanvasSegments = [
      { id: `${CANVAS_ID_1}#t=550,575`, label: 'Track spanning both sides', canvasIndex: 1, isCanvas: false, canvasDuration: 600, times: { start: 550, end: 575 } },
      { id: `${CANVAS_ID_2}#t=80,150`, label: 'Track spanning both sides', canvasIndex: 2, isCanvas: false, canvasDuration: 400, times: { start: 80, end: 150 } },
      { id: `${CANVAS_ID_1}#t=575,600`, label: 'Track within Side A after Side B', canvasIndex: 2, isCanvas: false, canvasDuration: 600, times: { start: 575, end: 600 } },
    ];

    // Playhead time returned by the stubbed player.currentTime()
    let playerTime = 0;

    // Trigger a 'timeupdate' event at a given time, and wait out the throttle on 'timpupdate' handler
    const timeUpdateAt = async (player, time, event = 'timeupdate') => {
      playerTime = time;
      act(() => { player.trigger(event); });
      await act(async () => new Promise((r) => setTimeout(r, 20)));
    };

    // Helper function to set up the player with 'structureOnlyPlayback' enabled
    const setupPlayer = async ({
      manifest, canvasIndex = 0, canvasSegments, structureOnlyPlayback = true, initTime = 0,
      elementTestId = 'videojs-video-element',
    }) => {
      await renderPlayer({
        manifest, canvasIndex,
        manifestOverrides: { canvasSegments, structureOnlyPlayback },
        playerOverrides: { clickedUrl: '', searchMarkers: [] }
      });
      const player = await triggerLoadedMetadata(elementTestId);

      // Stub player.currentTime() and player.pause() functions
      player.currentTime = jest.fn((t) => (t !== undefined ? undefined : playerTime));
      player.pause = jest.fn();

      // 'loadeddata' marks the player as ready and enables the 'timeupdate' handler
      act(() => { player.trigger('loadeddata'); });

      // Move the playhead into the first timespan
      await timeUpdateAt(player, initTime);

      return player;
    };

    describe('is turned ON', () => {
      describe('with two timespans with a gap in-between on one Canvas', () => {
        let player;
        beforeEach(async () => {
          player = await setupPlayer({ manifest: videoManifest, canvasSegments, initTime: 158 });
        });

        test('skips the gap to the next timespan past the active timespan', async () => {
          await timeUpdateAt(player, 160);
          expect(player.currentTime).toHaveBeenCalledWith(301);
        });

        describe('does not jump to the next timespan when', () => {
          test('programatically seeked into a timestamp not in structures', async () => {
            act(() => { player.trigger('seeking'); });
            await timeUpdateAt(player, 200);

            expect(player.currentTime).not.toHaveBeenCalledWith(301);
          });

          test('manually seeked onto a timestamp not in structures', async () => {
            await timeUpdateAt(player, 200, { type: 'timeupdate', manuallyTriggered: true });
            expect(player.currentTime).not.toHaveBeenCalledWith(301);
          });
        });

        test('pauses player when the end of the last timespan is reached', async () => {
          // Play into the last timespan
          await timeUpdateAt(player, 305);
          expect(player.pause).not.toHaveBeenCalled();

          await timeUpdateAt(player, 308);
          expect(player.pause).toHaveBeenCalledTimes(1);
        });
      });

      describe('with timespans in alternating Canvases, switches the Canvas from', () => {
        test('1 -> 2 when active timespan on Canvas 1 ends', async () => {
          const player = await setupPlayer({
            manifest: crossRangeWithSwitchBack, canvasSegments: altCanvasSegments,
            initTime: 551, elementTestId: 'videojs-audio-element',
          });
          await timeUpdateAt(player, 575);
          await waitFor(() => {
            expect(player.canvasIndex).toBe(1);
          });

          // Canvas 2 loads from 0
          playerTime = 0;
          act(() => { player.trigger('loadedmetadata'); });
          // Then the structure-only playback advances the playhead to the next timespan
          expect(player.currentTime).toHaveBeenCalledWith(80);
        });

        test('2 -> 1 when active timespan on Canvas 2 ends', async () => {
          // Load player with Canvas 2 with playhead inside the timespan
          const player = await setupPlayer({
            manifest: crossRangeWithSwitchBack, canvasSegments: altCanvasSegments, canvasIndex: 1,
            initTime: 81, elementTestId: 'videojs-audio-element',
          });

          // Move playhead to the end of the active times on Canvas 2
          await timeUpdateAt(player, 150);
          await waitFor(() => {
            expect(player.canvasIndex).toBe(0);
          });

          // Canvas 1 loads from 0
          playerTime = 0;
          act(() => { player.trigger('loadedmetadata'); });
          // Then the structure-only playback advances the playhead to the next timespan
          expect(player.currentTime).toHaveBeenCalledWith(575);
        });
      });
    });

    describe('is turned OFF', () => {
      describe('with two timespans with a gap in-between on one Canvas', () => {
        test('does not skip the gap to the next timespan past the active timespan', async () => {
          const player = await setupPlayer({
            manifest: videoManifest, canvasSegments, initTime: 158,
            structureOnlyPlayback: false
          });

          await timeUpdateAt(player, 160);
          expect(player.currentTime).not.toHaveBeenCalledWith(301);
        });
      });

      describe('with timespans in alternating Canvases', () => {
        test('does not switch Canvas from 1 -> 2 when active timespan on Canvas 1 ends', async () => {
          const player = await setupPlayer({
            manifest: crossRangeWithSwitchBack, canvasSegments, initTime: 551, elementTestId: 'videojs-audio-element',
            structureOnlyPlayback: false,
          });

          await timeUpdateAt(player, 575);

          // Playback continues on Canvas 1 without moving the playhead
          expect(player.canvasIndex).toBe(0);
          expect(player.currentTime).not.toHaveBeenCalledWith(expect.any(Number));
        });
      });
    });
  });

  describe('feature: sequence selection and navigation', () => {
    const sequences = {
      items: [
        {
          id: 'https://example.com/alternate-sequence-video/range/s1',
          label: 'Physical sequence', canvasOrder: [1, 0], isManifestOrder: false
        },
        {
          id: 'https://example.com/alternate-sequence-video/range/s2',
          label: 'Author-intended sequence', canvasOrder: [0, 1], isManifestOrder: false
        },
        { id: 'manifest-order', label: 'Manifest order', canvasOrder: [0, 1], isManifestOrder: true }
      ],
      activeIndex: 0
    };

    describe('without sequence Ranges', () => {
      test('doesn\'t render the sequence menu', async () => {
        await renderPlayer({ manifest: videoManifest, canvasIndex: 0 });
        await triggerLoadedMetadata('videojs-video-element');
        expect(screen.queryByTestId('videojs-sequence-menu')).not.toBeInTheDocument();
      });

      test('correctly changes previous/next Canvases', async () => {
        await renderPlayer({ manifest: videoManifest, canvasIndex: 1 });
        const player = await triggerLoadedMetadata('videojs-video-element');

        expect(screen.getByTestId('videojs-next-button')
          .querySelector('.vjs-control-text').textContent).toEqual('');
        expect(screen.getByTestId('videojs-previous-button')
          .querySelector('.vjs-control-text').textContent).toEqual('Previous Canvas');

        act(() => { fireEvent.click(screen.getByTestId('videojs-previous-button')); });

        await waitFor(() => {
          expect(screen.getAllByTestId('videojs-video-element')[0].dataset.canvasindex)
            .toEqual('0');
        });
        act(() => player.trigger('loadstart'));

        expect(screen.getByTestId('videojs-next-button')
          .querySelector('.vjs-control-text').textContent).toEqual('Next Canvas');
        expect(screen.getByTestId('videojs-previous-button')
          .querySelector('.vjs-control-text').textContent).toEqual('Replay');
      });
    });

    test('renders the sequence menu with first sequence selected', async () => {
      await renderPlayer({ manifest: sequenceManifest, canvasIndex: 1, manifestOverrides: { sequences } });
      await triggerLoadedMetadata('videojs-video-element');

      expect(screen.queryByTestId('videojs-sequence-menu')).toBeInTheDocument();
      expect(screen.queryByText('Playback order: Physical sequence')).toBeInTheDocument();

      const sequenceMenuItems = screen.getAllByTestId('videojs-sequence-menu-item');
      expect(sequenceMenuItems[0].querySelector('.vjs-menu-item-text').textContent).toEqual('Physical sequence');
      expect(sequenceMenuItems[0]).toHaveAttribute('aria-checked', 'true');

      expect(sequenceMenuItems[1].querySelector('.vjs-menu-item-text').textContent).toEqual('Author-intended sequence');
      expect(sequenceMenuItems[1]).toHaveAttribute('aria-checked', 'false');
      expect(sequenceMenuItems[2].querySelector('.vjs-menu-item-text').textContent).toEqual('Manifest order');
      expect(sequenceMenuItems[2]).toHaveAttribute('aria-checked', 'false');
    });

    describe('selecting a sequence', () => {
      const renderPlayerWithDefault = async () => {
        await renderPlayer({ manifest: sequenceManifest, canvasIndex: 1, manifestOverrides: { sequences } });
        const player = await triggerLoadedMetadata('videojs-video-element');
        act(() => player.trigger('loadstart'));

        const sequenceMenuItems = screen.getAllByTestId('videojs-sequence-menu-item');
        return { player, sequenceMenuItems };
      };

      test('updates the menu', async () => {
        const { sequenceMenuItems } = await renderPlayerWithDefault();

        act(() => { fireEvent.click(sequenceMenuItems[1]); });

        expect(screen.queryByText('Playback order: Author-intended sequence')).toBeInTheDocument();

        expect(sequenceMenuItems[0]).toHaveAttribute('aria-checked', 'false');
        expect(sequenceMenuItems[1]).toHaveAttribute('aria-checked', 'true');
      });

      test('shows a playback notice', async () => {
        const { sequenceMenuItems } = await renderPlayerWithDefault();
        expect(screen.queryByTestId('videojs-sequence-notice')).toBeInTheDocument();

        const sequenceNotice = screen.getByTestId('videojs-sequence-notice');
        expect(sequenceNotice).not.toHaveClass('vjs-sequence-notice--visible');

        act(() => { fireEvent.click(sequenceMenuItems[1]); });

        expect(sequenceNotice).toHaveTextContent('Now playing in: Author-intended sequence');
        expect(sequenceNotice).toHaveClass('vjs-sequence-notice--visible');
        expect(sequenceNotice).toHaveAttribute('aria-live', 'polite');
      });

      test('updates the previous/next button control texts', async () => {
        const { player, sequenceMenuItems } = await renderPlayerWithDefault();
        expect(screen.getByTestId('videojs-next-button')
          .querySelector('.vjs-control-text').textContent).toEqual('Next: Atto Primo');

        act(() => { fireEvent.click(sequenceMenuItems[1]); });

        await waitFor(() => {
          expect(screen.getAllByTestId('videojs-video-element')[0].dataset.canvasindex)
            .toEqual('0');
        });
        act(() => player.trigger('loadstart'));

        expect(screen.getByTestId('videojs-next-button')
          .querySelector('.vjs-control-text').textContent).toEqual('Next: Atto Secondo');
        expect(screen.getByTestId('videojs-previous-button')
          .querySelector('.vjs-control-text').textContent).toEqual('Replay');
      });
    });

    describe('updates previous/next button control texts', () => {
      test('when Canvas is changed via next button click', async () => {
        await renderPlayer({ manifest: sequenceManifest, canvasIndex: 1, manifestOverrides: { sequences } });
        const player = await triggerLoadedMetadata('videojs-video-element');

        expect(screen.getByTestId('videojs-next-button')
          .querySelector('.vjs-control-text').textContent).toEqual('Next: Atto Primo');
        expect(screen.getByTestId('videojs-previous-button')
          .querySelector('.vjs-control-text').textContent).toEqual('Replay');

        act(() => { fireEvent.click(screen.getByTestId('videojs-next-button')); });

        await waitFor(() => {
          expect(screen.getAllByTestId('videojs-video-element')[0].dataset.canvasindex)
            .toEqual('0');
        });
        act(() => player.trigger('loadstart'));

        expect(screen.getByTestId('videojs-next-button')
          .querySelector('.vjs-control-text').textContent).toEqual('');
        expect(screen.getByTestId('videojs-previous-button')
          .querySelector('.vjs-control-text').textContent).toEqual('Previous: Atto Secondo');
      });

      test('when Canvas is ended', async () => {
        await renderPlayer({ manifest: sequenceManifest, canvasIndex: 1, manifestOverrides: { sequences, autoAdvance: true } });
        const player = await triggerLoadedMetadata('videojs-video-element');

        expect(screen.getByTestId('videojs-next-button')
          .querySelector('.vjs-control-text').textContent).toEqual('Next: Atto Primo');
        expect(screen.getByTestId('videojs-previous-button')
          .querySelector('.vjs-control-text').textContent).toEqual('Replay');

        act(() => { player.trigger('loadeddata'); });
        act(() => { player.trigger('play'); });
        act(() => { player.trigger('ended'); });

        await waitFor(() => {
          expect(screen.getAllByTestId('videojs-video-element')[0].dataset.canvasindex)
            .toEqual('0');
        });

        act(() => { player.trigger('loadstart'); });

        await waitFor(() => {
          expect(screen.getByTestId('videojs-next-button')
            .querySelector('.vjs-control-text').textContent).toEqual('');
          expect(screen.getByTestId('videojs-previous-button')
            .querySelector('.vjs-control-text').textContent).toEqual('Previous: Atto Secondo');
        });
      });
    });
  });
});
