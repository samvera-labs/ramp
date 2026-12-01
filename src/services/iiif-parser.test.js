import manifest from '@TestData/transcript-annotation';
import volleyballManifest from '@TestData/volleyball-for-boys';
import lunchroomManifest from '@TestData/lunchroom-manners';
import crossRangeManifest, { crossRangeWithSwitchBack } from '@TestData/multi-part-ranges';
import manifestWoStructure from '@TestData/transcript-canvas';
import singleSrcManifest from '@TestData/transcript-multiple-canvas';
import autoAdvanceManifest from '@TestData/multiple-canvas-auto-advance';
import playlistManifest from '@TestData/playlist';
import emptyManifest from '@TestData/empty-manifest';
import singleCanvasManifest from '@TestData/single-canvas';
import multiCanvasV4Manifest from '@TestData/multi-canvas-v4';
import audiannotateTest from '@TestData/audiannotate-test';
import adManifest from '@TestData/ad-annotation';
import authManifest from '@TestData/auth-manifest';
import outOfRangeManifest from '@TestData/out-of-range-structure';
import rangeMetadataManifest from '@TestData/range-metadata';
import waveformManifestRaw from '@TestData/waveform-example';
import sequenceManifest, { invalidSequenceRanges, nestedSequenceRange } from '@TestData/sequence-range';
import * as iiifParser from './iiif-parser';
import * as util from './utility-helpers';
import cloneDeep from 'lodash/cloneDeep';

describe('iiif-parser', () => {
  describe('canvasesInManifest()', () => {
    it('returns a list of canvases in the manifest', () => {
      const canvases = iiifParser.canvasesInManifest(lunchroomManifest);
      expect(canvases).toHaveLength(2);
    });

    it('returns information related to each canvas', () => {
      const canvases = iiifParser.canvasesInManifest(manifest);
      expect(canvases).toHaveLength(2);
      expect(canvases[0].canvasId).toEqual(
        'https://example.com/sample/transcript-annotation/canvas/1',
      );
      expect(canvases[0].duration).toEqual(572.034);
      expect(canvases[0].range).toEqual({ start: 0, end: 572.034 });
      expect(canvases[0].isEmpty).toBeFalsy();
      expect(canvases[0].summary).toBeUndefined();
      expect(canvases[0].homepage).toEqual('');
      expect(canvases[0].searchService).toEqual(
        'http://example.com/sample/transcript-annotation/canvas/1/search',
      );
    });

    it('returns each canvas is empty or not', () => {
      const canvases = iiifParser.canvasesInManifest(manifest);
      expect(canvases).toHaveLength(2);
      expect(canvases[0]).toHaveProperty('canvasId');
      expect(canvases[0].canvasId).toEqual(
        'https://example.com/sample/transcript-annotation/canvas/1',
      );
      expect(canvases[0]).toHaveProperty('isEmpty');
      expect(canvases[0].isEmpty).toBeFalsy();
      expect(canvases[1].canvasId).toEqual(
        'https://example.com/sample/transcript-annotation/canvas/2',
      );
      expect(canvases[1].isEmpty).toBeTruthy();
    });

    it('returns empty list for empty Manifest', () => {
      const canvases = iiifParser.canvasesInManifest(emptyManifest);
      expect(canvases).toHaveLength(0);
    });

    it('throws an error when items list in not present in the Manifest', () => {
      // Mock console.error function
      const originalError = console.error;
      console.error = jest.fn();
      const manifestWoItems = {
        '@context': [
          'http://www.w3.org/ns/anno.jsonld',
          'http://iiif.io/api/presentation/3/context.json',
        ],
        type: 'Manifest',
        id: 'https://example.com/manifest/empty-manifest',
        label: {
          en: ['No items Manifest'],
        },
        metadata: [],
      };
      expect(() => {
        iiifParser.canvasesInManifest(manifestWoItems);
      }).toThrowError('Error encountered. Please check your Manifest.');
      // Re-set console.error to original function
      console.error = originalError;
    });

    describe('with a playlist manifest', () => {
      it('returns summary for all canvases', () => {
        const canvases = iiifParser.canvasesInManifest(playlistManifest);
        expect(canvases).toHaveLength(6);
        // Empty Canvas => for inaccessible items
        expect(canvases[0]).toHaveProperty('summary');
        expect(canvases[0].summary).toEqual(
          'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua',
        );
        // Canvas with items
        expect(canvases[2]).toHaveProperty('summary');
        expect(canvases[2].summary).toEqual('Clip from Volleyball for boys');
        // Returns undefined when summary is not present in the Canvas
        expect(canvases[3]).toHaveProperty('summary');
        expect(canvases[3].summary).toEqual(undefined);
      });

      test('returns positional homepage for all canvases', () => {
        const canvases = iiifParser.canvasesInManifest(playlistManifest);
        expect(canvases).toHaveLength(6);
        // Empty Canvas => for inaccessible items
        expect(canvases[0]).toHaveProperty('homepage');
        expect(canvases[0].homepage).toEqual(
          'https://example.com/playlists/1?position=1',
        );
        // Canvas with items
        expect(canvases[2]).toHaveProperty('homepage');
        expect(canvases[2].homepage).toEqual(
          'https://example.com/playlists/1?position=3',
        );
        // Returns undefined when summary is not present in the Canvas
        expect(canvases[3]).toHaveProperty('homepage');
        expect(canvases[3].homepage).toEqual(
          'https://example.com/playlists/1?position=4',
        );
      });

      it('returns information related to each Canvas', () => {
        const canvases = iiifParser.canvasesInManifest(playlistManifest);
        expect(canvases).toHaveLength(6);
        // For an inaccessible item
        expect(canvases[0].canvasId).toEqual(
          'http://example.com/playlists/1/canvas/1',
        );
        expect(canvases[0].duration).toBeNaN();
        expect(canvases[0].range).toEqual({ start: 0, end: NaN });
        expect(canvases[0].isEmpty).toBeTruthy();
        expect(canvases[0].summary).toEqual(
          'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua',
        );
        expect(canvases[0].homepage).toEqual(
          'https://example.com/playlists/1?position=1',
        );
        expect(canvases[0].searchService).toBeNull();
        // For a clipped item
        expect(canvases[4].canvasId).toEqual(
          'http://example.com/playlists/1/canvas/5',
        );
        expect(canvases[4].duration).toEqual(662.037);
        expect(canvases[4].range).toEqual({ start: 35, end: 40 });
        expect(canvases[4].isEmpty).toBeFalsy();
        expect(canvases[4].summary).toEqual(
          'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod \
tempor incididunt ut labore et dolore magna aliqua',
        );
        expect(canvases[4].homepage).toEqual(
          'https://example.com/playlists/1?position=5',
        );
        expect(canvases[4].searchService).toBeNull();
      });
    });

    test('returns authService on each Canvas', () => {
      const canvases = iiifParser.canvasesInManifest(authManifest);
      expect(canvases[0].authService).not.toBeNull();
      expect(canvases[0].authService.version).toBe(2);
      expect(canvases[0].authService.probe.type).toBe('AuthProbeService2');
      expect(canvases[1].authService).toBeNull();
    });

    describe('returns waveform information', () => {
      test('returns an empty array for waveform by default', () => {
        const canvases = iiifParser.canvasesInManifest(lunchroomManifest);
        expect(canvases[0].waveform).toEqual([]);
      });

      test('returns waveform from both "seeAlso" and "accompanyingCanvas" props', () => {
        const manifestWithWaveforms = {
          items: [
            {
              id: 'http://example.com/canvas/1',
              type: 'Canvas',
              duration: 60,
              items: [
                { items: [{ body: { id: 'http://example.com/1.mp3' } }] },
              ],
              seeAlso: [
                {
                  id: 'http://example.com/waveform-1.json',
                  type: 'Dataset',
                  format: 'application/json',
                },
              ],
            },
            {
              id: 'http://example.com/canvas/2',
              type: 'Canvas',
              duration: 60,
              items: [
                { items: [{ body: { id: 'http://example.com/2.mp3' } }] },
              ],
            },
            {
              id: 'http://example.com/canvas/3',
              type: 'Canvas',
              duration: 60,
              items: [
                { items: [{ body: { id: 'http://example.com/3.mp3' } }] },
              ],
              accompanyingCanvas: {
                type: 'Canvas',
                label: { en: ['Waveform data as an image'] },
                items: [
                  {
                    type: 'AnnotationPage',
                    items: [
                      {
                        type: 'Annotation',
                        motivation: 'painting',
                        body: {
                          id: 'http://example.com/waveform-3.png',
                          type: 'Image',
                          format: 'image/jpeg',
                        },
                      },
                    ],
                  },
                ],
              },
            },
          ],
        };
        const canvases = iiifParser.canvasesInManifest(manifestWithWaveforms);
        expect(canvases[0].waveform).toEqual([
          {
            id: 'http://example.com/waveform-1.json',
            format: 'application/json',
            waveformType: 'data',
            source: 'seeAlso',
          },
        ]);
        expect(canvases[1].waveform).toEqual([]);
        expect(canvases[2].waveform).toEqual([
          {
            id: 'http://example.com/waveform-3.png',
            format: 'image/jpeg',
            waveformType: 'image',
            source: 'accompanyingCanvas',
          },
        ]);
      });
    });
  });

  describe('getMediaInfo()', () => {
    let originalError;
    beforeEach(() => {
      // Mock canPlayType to always return 'maybe' (truthy value)
      HTMLMediaElement.prototype.canPlayType = jest.fn(() => 'maybe');
      // Mock console.error function
      originalError = console.error;
      console.error = jest.fn();
    });
    afterEach(() => {
      jest.restoreAllMocks();
      console.error = originalError;
    });

    describe('with Presentation 3 Manifest', () => {
      it('returns sources, mediaType and parsing error (if any)', () => {
        const { sources, mediaType, error } = iiifParser.getMediaInfo({
          manifest: lunchroomManifest,
          canvasIndex: 0,
        });
        expect(sources).toHaveLength(3);
        expect(mediaType).toBe('video');
        expect(error).toBeNull();
        expect(sources[0]).toEqual({
          src: 'https://example.com/manifest/high/lunchroom_manners_1024kb.mp4',
          key: 'https://example.com/manifest/high/lunchroom_manners_1024kb.mp4',
          type: 'video/mp4',
          label: 'High',
          kind: 'Video',
        });
      });

      it('resolves quality to auto, when not given', () => {
        const { sources } = iiifParser.getMediaInfo({
          manifest: lunchroomManifest,
          canvasIndex: 0,
        });
        expect(sources).toHaveLength(3);
        expect(sources[2]).toEqual({
          src: 'https://example.com/manifest/low/lunchroom_manners_256kb.mp4',
          key: 'https://example.com/manifest/low/lunchroom_manners_256kb.mp4',
          label: 'auto',
          type: 'video/mp4',
          selected: true,
          kind: 'Video',
        });
        expect(sources[2].selected).toBeTruthy();
      });

      it("selects the first source when quality 'auto' is not present", () => {
        const { sources } = iiifParser.getMediaInfo({
          manifest: lunchroomManifest,
          canvasIndex: 1,
        });
        expect(sources[0].selected).toBeTruthy();
      });

      it('sets default source when not multisourced', () => {
        const originalWarn = console.warn;
        console.warn = jest.fn();
        const { sources } = iiifParser.getMediaInfo({
          manifest: singleSrcManifest,
          canvasIndex: 0,
        });
        expect(sources).toHaveLength(1);
        expect(sources[0].src).toEqual(
          'https://example.com/sample/high/media.mp4',
        );
        console.warn = originalWarn;
      });

      it('appends start time to src when there is a manifest start', () => {
        const { sources } = iiifParser.getMediaInfo({
          manifest: lunchroomManifest,
          canvasIndex: 1,
          startTime: 120.5,
        });
        expect(sources[0].src).toEqual(
          'https://example.com/manifest/high/lunchroom_manners_1024kb.mp4#t=120.5,660',
        );
      });
    });

    describe('with a Presentation 4 Manifest', () => {
      let originalError;
      beforeAll(() => {
        originalError = console.error;
        console.error = jest.fn();
      });

      afterAll(() => (console.error = originalError));

      it('returns sources, mediaType for a video resource with type="Canvas"', () => {
        const { sources, mediaType, error } = iiifParser.getMediaInfo({
          manifest: multiCanvasV4Manifest,
          canvasIndex: 0,
          version: '4',
        });
        expect(sources).toHaveLength(1);
        expect(mediaType).toBe('video');
        expect(error).toBeNull();
        expect(sources[0]).toEqual({
          src: 'http://example.com/low.mp4',
          key: 'http://example.com/low.mp4',
          type: 'video/mp4',
          label: 'Low',
          kind: 'Video',
          selected: true,
        });
      });

      it('returns sources, mediaType for an audio resource with type="Timeline"', () => {
        const { sources, mediaType, error } = iiifParser.getMediaInfo({
          manifest: multiCanvasV4Manifest,
          canvasIndex: 2,
          version: '4',
        });
        expect(sources).toHaveLength(1);
        expect(mediaType).toBe('sound');
        expect(error).toBeNull();
        expect(sources[0]).toEqual({
          src: 'http://example.com/audio-canvas.mp3',
          key: 'http://example.com/audio-canvas.mp3',
          type: 'audio/mpeg',
          label: 'auto',
          kind: 'Sound',
          selected: true,
        });
      });

      it('returns nothing for an image resource with type="Canvas"', () => {
        const originalError = console.error;
        console.error = jest.fn();
        const { sources, mediaType, poster } = iiifParser.getMediaInfo({
          manifest: multiCanvasV4Manifest,
          canvasIndex: 1,
          version: '4',
        });
        expect(sources).toHaveLength(0);
        // Media type defaults to video to show any error messages in the player container in UI
        expect(mediaType).toBe('video');
        expect(poster).toEqual('This item cannot be played.');
        console.error = originalError;
      });

      it('resolves quality to auto, when not given', () => {
        const { sources } = iiifParser.getMediaInfo({
          manifest: multiCanvasV4Manifest,
          canvasIndex: 3,
          version: '4',
        });
        expect(sources).toHaveLength(3);
        expect(sources[2]).toEqual({
          src: 'https://example.com/manifest/low/audio_256kb.mp3',
          key: 'https://example.com/manifest/low/audio_256kb.mp3',
          label: 'auto',
          type: 'audio/mpeg',
          selected: true,
          kind: 'Sound',
        });
        expect(sources[2].selected).toBeTruthy();
      });

      it('sets default source when not multisourced', () => {
        const originalWarn = console.warn;
        console.warn = jest.fn();
        const { sources } = iiifParser.getMediaInfo({
          manifest: multiCanvasV4Manifest,
          canvasIndex: 0,
          version: '4',
        });
        expect(sources).toHaveLength(1);
        expect(sources[0].src).toEqual('http://example.com/low.mp4');
        console.warn = originalWarn;
      });

      it('appends start time to src when there is a custom start', () => {
        const { sources } = iiifParser.getMediaInfo({
          manifest: multiCanvasV4Manifest,
          canvasIndex: 0,
          version: '4',
          startTime: 120.5,
        });
        expect(sources[0].src).toEqual(
          'http://example.com/low.mp4#t=120.5,7278.422',
        );
      });

      describe('with "supplementing" Annotation with "provides" value', () => {
        it('["transcript"] is excluded from tracks', () => {
          const { tracks } = iiifParser.getMediaInfo({
            manifest: multiCanvasV4Manifest,
            canvasIndex: 2, version: '4',
          });
          expect(tracks).toHaveLength(0);
        });

        it('["subtitles"] is appended as a track', () => {
          const { tracks } = iiifParser.getMediaInfo({
            manifest: multiCanvasV4Manifest,
            canvasIndex: 3, version: '4',
          });
          expect(tracks).toHaveLength(2);
          expect(tracks[1].label).toEqual('Subtitles in WebVTT format');
          expect(tracks[1].kind).toEqual('subtitles');
        });

        it('["transcript", "closedCaptions"] is appended as a track', () => {
          const { tracks } = iiifParser.getMediaInfo({
            manifest: multiCanvasV4Manifest,
            canvasIndex: 3, version: '4',
          });
          expect(tracks).toHaveLength(2);
          expect(tracks[0].label).toEqual('Caption Transcript in WebVTT format');
          expect(tracks[0].kind).toEqual('subtitles');
          expect(tracks[1].label).toEqual('Subtitles in WebVTT format');
          expect(tracks[1].kind).toEqual('subtitles');
        });

        it('["audioDescription"] is appended as a track', () => {
          const { audioDescTracks } = iiifParser.getMediaInfo({
            manifest: multiCanvasV4Manifest,
            canvasIndex: 3, version: '4',
          });
          expect(audioDescTracks).toHaveLength(1);
          expect(audioDescTracks[0].label).toEqual('AD in WebVTT format');
          expect(audioDescTracks[0].kind).toEqual('descriptions');
        });
      });
    });

    it('returns an error when invalid canvas index is given', () => {
      expect(
        iiifParser.getMediaInfo({
          manifest: lunchroomManifest,
          canvasIndex: -1,
        }),
      ).toEqual({
        error: 'Error fetching content',
        sources: [],
        tracks: [],
        canvasTargets: [],
      });
    });

    it('returns an error when given Manifest has no items (canvases)', () => {
      expect(
        iiifParser.getMediaInfo({
          manifest: emptyManifest,
          canvasIndex: 0,
        }),
      ).toEqual({
        sources: [],
        tracks: [],
        poster: 'No media resource(s). Please check your Manifest.',
        canvasTargets: [],
      });
    });

    it('returns an error when body `prop` is empty', () => {
      expect(
        iiifParser.getMediaInfo({ manifest: manifest, canvasIndex: 1 }),
      ).toHaveProperty('error', 'No resources found in Canvas');
    });

    describe('resolves tracks', () => {
      describe('in supplementing annotations', () => {
        it('with generic ids', () => {
          const expectedObject = {
            src: 'https://example.com/manifest/lunchroom_manners.vtt',
            key: 'https://example.com/manifest/lunchroom_manners.vtt',
            kind: 'subtitles',
            type: 'text/vtt',
            srclang: 'en',
            label: 'Captions in WebVTT format',
          };
          const { tracks } = iiifParser.getMediaInfo({
            manifest: lunchroomManifest,
            canvasIndex: 0,
          });
          expect(tracks[0]).toEqual(expectedObject);
        });

        it('with captions in the id', () => {
          // Avalon-specific
          const expectedObject = {
            src: 'https://example.com/manifest/lunchroom_manners/captions',
            key: 'https://example.com/manifest/lunchroom_manners/captions',
            kind: 'subtitles',
            type: 'text/vtt',
            srclang: 'en',
            label: 'Captions in WebVTT format',
          };
          const { tracks } = iiifParser.getMediaInfo({
            manifest: lunchroomManifest,
            canvasIndex: 1,
          });
          expect(tracks).toHaveLength(1);
          expect(tracks[0]).toEqual(expectedObject);
        });

        it('returns [] for tracks when not given', () => {
          const { tracks } = iiifParser.getMediaInfo({
            manifest: volleyballManifest,
            canvasIndex: 0,
          });
          expect(tracks).toEqual([]);
        });

        it('separates audio description tracks into audioDescTracks', () => {
          const { tracks, audioDescTracks } = iiifParser.getMediaInfo({
            manifest: adManifest,
            canvasIndex: 0,
          });
          expect(audioDescTracks).toHaveLength(1);
          expect(audioDescTracks[0].kind).toEqual('descriptions');
          expect(audioDescTracks[0].src).toContain('/descriptions');
          expect(tracks).toHaveLength(0);
        });
      });
    });
  });

  it('getCanvasId() returns canvas ID', () => {
    expect(
      iiifParser.getCanvasId(
        'http://example.com/sample/transcript-annotation/canvas/1#t=0,374',
      ),
    ).toEqual('http://example.com/sample/transcript-annotation/canvas/1');
  });

  describe('getPlaceholderResource()', () => {
    let originalError;
    beforeAll(() => {
      // Mock console.error function
      originalError = console.error;
      console.error = jest.fn();
    });

    afterAll(() => console.error = originalError);

    it('returns url for video manifest', () => {
      const posterUrl = iiifParser.getPlaceholderResource(
        lunchroomManifest.items[0],
        true,
      );
      expect(posterUrl).toEqual(
        'https://example.com/manifest/poster/lunchroom_manners_poster.jpg',
      );
    });

    it('returns null for audio manifest', () => {
      const posterUrl = iiifParser.getPlaceholderResource(
        manifest.items[0],
        true,
      );
      expect(posterUrl).toBeNull();
    });

    it('returns placeholderCanvas text and sets timer to given duration', () => {
      const itemMessage = iiifParser.getPlaceholderResource(manifest.items[1]);
      expect(itemMessage).toEqual(
        'You do not have permission to playback this item. \nPlease contact support to report this error: <a href="mailto:admin-list@example.com">admin-list@example.com</a>.\n',
      );
      expect(util.CANVAS_MESSAGE_TIMEOUT).toEqual(4000);
    });

    it('returns placeholderCanvas text and sets timer to default when duration is not defined', () => {
      const itemMessage = iiifParser.getPlaceholderResource(
        playlistManifest.items[0],
      );
      expect(itemMessage).toEqual(
        'You do not have permission to playback this item.',
      );
      expect(util.CANVAS_MESSAGE_TIMEOUT).toEqual(10000);
    });

    it('returns hard coded text when placeholderCanvas has no text and sets timer to default', () => {
      const itemMessage = iiifParser.getPlaceholderResource(
        lunchroomManifest.items[0],
      );
      expect(itemMessage).toEqual('This item cannot be played.');
      expect(util.CANVAS_MESSAGE_TIMEOUT).toEqual(10000);
    });

    it('returns default message when no placeholderCanvas is in the Canvas and sets timer to default', () => {
      const itemMessage = iiifParser.getPlaceholderResource(
        singleSrcManifest.items[0],
      );
      expect(console.error).toBeCalledTimes(1);
      expect(itemMessage).toEqual('This item cannot be played.');
      expect(util.CANVAS_MESSAGE_TIMEOUT).toEqual(10000);
    });

    describe('with a Presentation 4 Canvas', () => {
      it('returns url from placeholderContainer', () => {
        const posterUrl = iiifParser.getPlaceholderResource(
          multiCanvasV4Manifest.items[0],
          true,
          '4',
        );
        expect(posterUrl).toEqual(
          'http://example.com/multi-canvas-manifest-v4/poster/poster.jpg',
        );
      });

      it('does not find placeholderContainer when read as version "3"', () => {
        const posterUrl = iiifParser.getPlaceholderResource(
          multiCanvasV4Manifest.items[0],
          true,
          '3',
        );
        expect(posterUrl).toBeNull();
      });
    });
  });

  describe('getCustomStart()', () => {
    let originalWarn;
    beforeAll(() => {
      // Mock console.warn function
      originalWarn = console.warn;
      console.warn = jest.fn();
    });
    afterAll(() => {
      console.warn = originalWarn;
    });

    it('when type="Canvas" returns custom start canvas', () => {
      const customStart = iiifParser.getCustomStart(manifest);
      expect(customStart.type).toEqual('C');
      expect(customStart.time).toEqual(0);
      expect(customStart.canvas).toEqual(0);
    });

    describe('when type="SpecificResource"', () => {
      it('returns custom canvas and start time', () => {
        const customStart = iiifParser.getCustomStart(lunchroomManifest);
        expect(customStart.type).toEqual('SR');
        expect(customStart.time).toEqual(120.5);
        expect(customStart.canvas).toEqual(1);
      });

      it('returns custom start time', () => {
        const customStart = iiifParser.getCustomStart(volleyballManifest);
        expect(customStart.type).toEqual('SR');
        expect(customStart.time).toEqual(120.5);
        expect(customStart.canvas).toEqual(0);
      });
    });

    describe('with user props', () => {
      it('startCanvasId overrides start canvas in Manifest', () => {
        const customStart = iiifParser.getCustomStart(
          manifest,
          'https://example.com/sample/transcript-annotation/canvas/2',
        );
        expect(customStart.type).toEqual('C');
        expect(customStart.time).toEqual(0);
        expect(customStart.canvas).toEqual(1);
      });

      it('startCanvasTime overrides start time in Manifest', () => {
        const customStart = iiifParser.getCustomStart(
          lunchroomManifest,
          undefined,
          130,
        );
        expect(customStart.type).toEqual('SR');
        expect(customStart.time).toEqual(130);
        expect(customStart.canvas).toEqual(0);
      });

      it('both startCanvasId and startCanvasTime override start prop in Manifest', () => {
        const customStart = iiifParser.getCustomStart(
          manifest,
          'https://example.com/sample/transcript-annotation/canvas/2',
          120,
        );
        expect(customStart.type).toEqual('SR');
        expect(customStart.time).toEqual(120);
        expect(customStart.canvas).toEqual(1);
      });
    });

    it('returns default values when start property is not defined in Manifest', () => {
      const customStart = iiifParser.getCustomStart(manifestWoStructure);
      expect(customStart.type).toEqual('C');
      expect(customStart.time).toEqual(0);
      expect(customStart.canvas).toEqual(0);
      expect(customStart.isDefault).toBeTruthy();
    });

    it('returns values related to given start canvas ID', () => {
      const customStart = iiifParser.getCustomStart(
        playlistManifest,
        'http://example.com/playlists/1/canvas/3',
      );
      expect(customStart.type).toEqual('C');
      expect(customStart.time).toEqual(0);
      expect(customStart.canvas).toEqual(2);
    });

    it('returns values related to given start canvas time', () => {
      const customStart = iiifParser.getCustomStart(
        manifestWoStructure,
        undefined,
        23,
      );
      expect(customStart.type).toEqual('SR');
      expect(customStart.time).toEqual(23);
      expect(customStart.canvas).toEqual(0);
    });

    it('returns values related to given start canvas ID and time', () => {
      const customStart = iiifParser.getCustomStart(
        playlistManifest,
        'http://example.com/playlists/1/canvas/4',
        233,
      );
      expect(customStart.type).toEqual('SR');
      expect(customStart.time).toEqual(233);
      expect(customStart.canvas).toEqual(3);
    });

    it('returns zero as start time when given value is outside of Canvas duration', () => {
      const customStart = iiifParser.getCustomStart(
        playlistManifest,
        'http://example.com/playlists/1/canvas/4',
        653,
      );
      expect(customStart.type).toEqual('SR');
      expect(customStart.time).toEqual(0);
      expect(customStart.canvas).toEqual(3);
      expect(console.warn).toBeCalledTimes(1);
    });

    it('returns zero as current canvas index when given ID is not in the Manifest', () => {
      console.warn = jest.fn();
      const customStart = iiifParser.getCustomStart(
        playlistManifest,
        'http://example.com/playlists/1/canvas/33',
        653,
      );
      expect(customStart.type).toEqual('SR');
      expect(customStart.time).toEqual(0);
      expect(customStart.canvas).toEqual(0);
      expect(console.warn).toBeCalledTimes(1);
    });

    it('return default values with empty manifest', () => {
      const customStart = iiifParser.getCustomStart(
        emptyManifest,
        'http://example.com/playlists/1/canvas/33',
        653,
      );
      expect(customStart.type).toEqual('SR');
      expect(customStart.time).toEqual(0);
      expect(customStart.canvas).toEqual(0);
      expect(console.warn).toBeCalledTimes(1);
    });
  });

  describe('getRenderingFiles()', () => {
    it('with `rendering` prop only at manifest level', () => {
      const files = iiifParser.getRenderingFiles(lunchroomManifest, 0);
      expect(files.manifest.length).toBe(1);
      expect(files.manifest[0].label).toEqual(
        'Transcript rendering file (.vtt)',
      );
      expect(files.manifest[0].filename).toEqual('Transcript rendering file');
    });

    it('with `rendering` prop only at canvas level', () => {
      const files = iiifParser.getRenderingFiles(manifest, 0);
      expect(files.canvas.length).toBe(2);
      expect(files.canvas[0].label).toBe('Section 1');
      expect(files.canvas[0].files.length).toBe(1);
      expect(files.canvas[0].files[0].label).toEqual('Poster image (.jpg)');
      expect(files.canvas[0].files[0].filename).toEqual('Poster image');
    });

    it('with `rendering` prop at both canvas and manifest level', () => {
      const files = iiifParser.getRenderingFiles(volleyballManifest, 0);
      expect(files.manifest.length).toBe(1);
      expect(files.canvas.length).toBe(1);
      expect(files.manifest[0].label).toEqual('Transcript file (.txt)');
      expect(files.manifest[0].filename).toEqual('Transcript file');
      expect(files.canvas[0].label).toBe('Section 1');
      expect(files.canvas[0].files.length).toBe(1);
      expect(files.canvas[0].files[0].label).toEqual('Poster image (.jpg)');
      expect(files.canvas[0].files[0].filename).toEqual('Poster image');
    });

    it('without `rendering` prop at both canvas and manifest level', () => {
      const files = iiifParser.getRenderingFiles(audiannotateTest, 0);
      expect(files).toHaveProperty('manifest');
      expect(files).toHaveProperty('canvas');
      expect(files.canvas.length).toBe(2);
      expect(files.canvas[0].label).toBe('Section 1');
      expect(files.canvas[0].files.length).toBe(0);
      expect(files.canvas[1].label).toBe('Section 2');
      expect(files.canvas[1].files.length).toBe(0);
      expect(files.manifest.length).toBe(0);
    });
  });

  describe('getMetadata()', () => {
    let originalLogger;
    beforeAll(() => {
      // Mock console.error function
      originalLogger = console.log;
      console.log = jest.fn();
    });
    afterAll(() => {
      // Clean up mock
      console.log = originalLogger;
    });

    describe('reading only manifest-level metadata', () => {
      it('manifest with metadata returns a list of key, value pairs', () => {
        const { manifestMetadata, canvasMetadata, rights } =
          iiifParser.getMetadata(lunchroomManifest, false);
        expect(manifestMetadata.length).toBeGreaterThan(0);
        expect(canvasMetadata.length).toEqual(0);
        expect(manifestMetadata[0]).toEqual({
          label: 'Title',
          value: 'This is the title of the item!',
        });
        expect(rights).toEqual([
          {
            label: 'License',
            value:
              '<a href=http://creativecommons.org/licenses/by-sa/3.0/>http://creativecommons.org/licenses/by-sa/3.0/</a>',
          },
        ]);
      });

      it('manifest without metadata returns []', () => {
        const { manifestMetadata, canvasMetadata } = iiifParser.getMetadata(
          volleyballManifest,
          false,
        );
        expect(manifestMetadata).toEqual([]);
        expect(canvasMetadata.length).toEqual(0);
        expect(console.log).toBeCalledTimes(1);
      });
    });

    describe('reading canvas-level metadata', () => {
      it('canvas with metadata returns a list of key, value pairs', () => {
        const { manifestMetadata, canvasMetadata } = iiifParser.getMetadata(
          playlistManifest,
          true,
        );
        expect(manifestMetadata.length).toBeGreaterThan(0);
        expect(canvasMetadata.length).toEqual(6);
        expect(canvasMetadata[2].metadata[0]).toEqual({
          label: 'Title',
          value: 'Second Playlist Item',
        });
        expect(canvasMetadata[2]).toHaveProperty('rights');
        expect(canvasMetadata[2].rights[0]).toEqual({
          label: 'Attribution',
          value:
            '<span>Creative commons <a href="https://creativecommons.org/licenses/by-sa/3.0">CC BY-SA 3.0</a></span>',
        });
        // console.log is called twice for the 5 canvases without metadata
        expect(console.log).toBeCalledTimes(5);
      });

      it('canvas without metadata returns []', () => {
        const { manifestMetadata, canvasMetadata } = iiifParser.getMetadata(
          playlistManifest,
          true,
        );
        expect(manifestMetadata.length).toBeGreaterThan(0);
        expect(canvasMetadata.length).toEqual(6);
        expect(canvasMetadata[0].metadata).toEqual([]);
        // console.log is called twice for the 5 canvases without metadata
        expect(console.log).toBeCalledTimes(5);
      });
    });

    it('replaces new line characters with <br/> tags', () => {
      const { manifestMetadata, _ } = iiifParser.getMetadata(
        lunchroomManifest,
        false,
      );
      expect(manifestMetadata[3]).toEqual({
        label: 'Summary',
        value:
          'This is the summary field. It may include a summary of the item.<br><br>Does a  pre  tag exist here?<br><br><b>How about some bold?</b><br><br><i>Or italics?</i>',
      });
    });

    it('sanitize HTML in value for each metadata item', () => {
      const { manifestMetadata, _ } = iiifParser.getMetadata(lunchroomManifest);
      expect(manifestMetadata[0]).toEqual({
        label: 'Title',
        value: 'This is the title of the item!',
      });
      // Strips unsafe 'javascript:' from the metadata field
      expect(manifestMetadata[1]).toEqual({
        label: 'Date',
        value: '2023 (Creation date: 2023)<br><a>xss</a>',
      });
      expect(manifestMetadata[2]).toEqual({
        label: 'Main contributors',
        value:
          '<a href="mailto:johndoe@example.com">John Doe</a><br>The Avalon Media System Team',
      });
      // Strips unsafe 'data:' from the metadata field
      expect(manifestMetadata[4]).toEqual({
        label: 'Contributors',
        value: "Jon's Cats<br>Adorable Dogs<br><a>Cats &amp; Dogs</a>",
      });
      expect(manifestMetadata[5]).toEqual({
        label: 'Collection',
        value:
          '<a href="https://example.com/collections/fb4948403">Testing</a>',
      });
      expect(manifestMetadata[6]).toEqual({
        label: 'Related Items',
        value:
          '<a href="https://iu.edu">IU</a><br><a href="https://avalonmediasystem.org">Avalon Website</a>',
      });
      expect(manifestMetadata[7]).toEqual({
        label: 'Notes',
        value: '<a></a>',
      });
    });

    it('interprets null value as an empty string', () => {
      const { manifestMetadata, _ } = iiifParser.getMetadata(
        lunchroomManifest,
        false,
      );
      expect(manifestMetadata.length).toBeGreaterThan(0);
      expect(manifestMetadata[9]).toEqual({ label: 'Notes', value: '' });
    });
  });

  describe('parseAutoAdvance()', () => {
    describe('with manifest without auto-advance behavior', () => {
      it('should return true', () => {
        expect(iiifParser.parseAutoAdvance(manifest.behavior)).toBe(false);
      });
    });

    describe('with manifest with auto-advance behavior', () => {
      it('should return true', () => {
        expect(iiifParser.parseAutoAdvance(autoAdvanceManifest.behavior)).toBe(
          true,
        );
      });
    });
  });

  describe('getStructureRanges()', () => {
    let originalLogger;
    beforeAll(() => {
      // Mock console.log function for getMetadata()
      originalLogger = console.log;
      console.log = jest.fn();
    });
    afterAll(() => {
      // Clean up mock
      console.log = originalLogger;
    });

    describe('when "structures" is present', () => {
      describe('in a regular Manifest', () => {
        it('returns parsed structures and timespans', () => {
          const { structures, timespans, markRoot, hasCollapsibleStructure } =
            iiifParser.getStructureRanges(
              manifest,
              iiifParser.canvasesInManifest(manifest),
            );
          expect(structures).toHaveLength(2);
          expect(timespans).toHaveLength(12);
          expect(markRoot).toBeFalsy();
          expect(hasCollapsibleStructure).toBeTruthy();

          const firstStructCanvas = structures[0];
          expect(firstStructCanvas.label).toEqual('CD1 - Mahler, Symphony No.3');
          expect(firstStructCanvas.items).toHaveLength(3);
          expect(firstStructCanvas.isCanvas).toBeTruthy();
          expect(firstStructCanvas.isEmpty).toBeFalsy();
          expect(firstStructCanvas.isTitle).toBeTruthy();
          expect(firstStructCanvas.rangeId).toEqual(
            'https://example.com/sample/transcript-annotation/range/1',
          );

          expect(firstStructCanvas.id).toEqual(undefined);
          expect(firstStructCanvas.isClickable).toBeFalsy();
          expect(firstStructCanvas.duration).toEqual('09:32');
          expect(firstStructCanvas.canvasDuration).toEqual(572.034);
          expect(firstStructCanvas.times).toEqual({ start: 0, end: 0 });

          const firstTimespan = timespans[0];
          expect(firstTimespan).toEqual({
            canvasDuration: 572.034, canvasIndex: 1, duration: "06:14", isCanvas: false, isClickable: true,
            isEmpty: false, isRoot: false, isTitle: false, itemIndex: 1, items: [], label: "Track 1. I. Kraftig", metadata: [],
            homepage: "", id: "https://example.com/sample/transcript-annotation/canvas/1#t=0,374",
            rangeId: "https://example.com/sample/transcript-annotation/range/1-1", times: { end: 374, start: 0 },
            summary: undefined
          });
        });

        it('returns identical structures and timespans when there are no nested children', () => {
          const { structures, timespans, markRoot, hasCollapsibleStructure } =
            iiifParser.getStructureRanges(
              autoAdvanceManifest,
              iiifParser.canvasesInManifest(autoAdvanceManifest),
            );
          expect(structures).toHaveLength(1);
          expect(structures[0].items).toHaveLength(2);
          expect(timespans).toHaveLength(2);
          expect(markRoot).toBeTruthy();
          expect(hasCollapsibleStructure).toBeFalsy();

          const firstStructCanvas = structures[0].items[0];
          expect(firstStructCanvas).toEqual({
            canvasDuration: 3971.24, canvasIndex: 1, duration: "01:06:11", isCanvas: true, isClickable: true,
            isEmpty: false, isRoot: false, isTitle: false, itemIndex: 1, items: [], label: "Atto Primo", metadata: [],
            homepage: "", id: "https://iiif.io/api/cookbook/recipe/0065-opera-multiple-canvases/canvas/1#t=0,",
            rangeId: "https://iiif.io/api/cookbook/recipe/0065-opera-multiple-canvases/range/2", times: { end: 0, start: 0 },
            summary: undefined
          });
          const firstTimespan = timespans[0];
          expect(firstTimespan).toEqual(firstStructCanvas);
        });

        it('returns a section item for a Range with Canvas reference without a mediafragment', () => {
          const { structures, timespans, markRoot, hasCollapsibleStructure } =
            iiifParser.getStructureRanges(
              autoAdvanceManifest,
              iiifParser.canvasesInManifest(autoAdvanceManifest),
            );
          expect(structures).toHaveLength(1);
          expect(timespans).toHaveLength(2);
          expect(markRoot).toBeTruthy();
          expect(hasCollapsibleStructure).toBeFalsy();

          const secondStructCanvas = structures[0].items[1];
          expect(secondStructCanvas.isClickable).toBeTruthy();
          expect(secondStructCanvas).toEqual({
            canvasDuration: 3307.22, canvasIndex: 2, duration: "55:07", isCanvas: true, isClickable: true,
            isEmpty: false, isRoot: false, isTitle: false, itemIndex: 2, items: [], label: "Atto Secondo", metadata: [],
            homepage: "", id: "https://iiif.io/api/cookbook/recipe/0065-opera-multiple-canvases/canvas/2#t=0,",
            rangeId: "https://iiif.io/api/cookbook/recipe/0065-opera-multiple-canvases/range/3", times: { end: 0, start: 0 },
            summary: undefined
          });
        });

        it('returns "id" as a mediafragment with only start time for section items', () => {
          const { structures, timespans, markRoot, hasCollapsibleStructure } =
            iiifParser.getStructureRanges(
              lunchroomManifest,
              iiifParser.canvasesInManifest(lunchroomManifest),
            );
          expect(structures).toHaveLength(1);
          expect(timespans).toHaveLength(13);
          expect(markRoot).toBeTruthy();
          expect(hasCollapsibleStructure).toBeTruthy();

          const firstStructCanvas = structures[0].items[0];
          expect(firstStructCanvas.label).toEqual('Lunchroom Manners');
          expect(firstStructCanvas.isCanvas).toBeTruthy();
          expect(firstStructCanvas.id).toEqual(
            'https://example.com/manifest/lunchroom_manners/canvas/1#t=0,',
          );
          expect(firstStructCanvas.isClickable).toBeTruthy();
          expect(firstStructCanvas.canvasDuration).toEqual(660);
          expect(firstStructCanvas.times).toEqual({ start: 0, end: 0 });
        });

        it('returns structure with root for a single canvas manifest', () => {
          const { structures, timespans, markRoot, hasCollapsibleStructure } =
            iiifParser.getStructureRanges(
              singleCanvasManifest,
              iiifParser.canvasesInManifest(singleCanvasManifest),
            );
          expect(structures).toHaveLength(1);
          expect(timespans).toHaveLength(3);
          expect(markRoot).toBeFalsy();
          expect(hasCollapsibleStructure).toBeFalsy();

          expect(structures[0].items).toHaveLength(2);
          // First item in structures is the root
          expect(structures[0].isRoot).toBeTruthy();
        });
      });

      describe('in a playlist Manifest', () => {
        it('returns full Canvas duration for clipped playlist items', () => {
          const { structures } = iiifParser.getStructureRanges(
            playlistManifest, iiifParser.canvasesInManifest(playlistManifest), true
          );
          const clippedItem = structures[4];
          expect(clippedItem).toEqual({
            canvasDuration: 662.037, canvasIndex: 5, duration: '00:05', homepage: 'https://example.com/playlists/1?position=5',
            id: 'http://example.com/playlists/1/canvas/5#t=35.0,', isCanvas: true, isClickable: true,
            isEmpty: false, isRoot: false, isTitle: false, itemIndex: 5, items: [], label: 'Playlist Item 3',
            metadata: [], rangeId: 'http://example.com/playlists/1/range/4', times: { start: 35, end: 40 },
            summary: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua'

          });
        });

        it('returns structure without a root', () => {
          const { structures, markRoot, hasCollapsibleStructure } =
            iiifParser.getStructureRanges(
              playlistManifest, iiifParser.canvasesInManifest(playlistManifest), true
            );
          expect(structures).toHaveLength(6);
          expect(markRoot).toBeFalsy();
          expect(hasCollapsibleStructure).toBeFalsy();
          // First item in structures is not the root
          expect(structures[0].isRoot).toBeFalsy();
        });
      });
    });

    describe('when "structures" is not valid', () => {
      it('returns a Canvas-level section for each Canvas in Manifest (ToC)', () => {
        const { structures, timespans, markRoot, hasCollapsibleStructure } = iiifParser.getStructureRanges(
          adManifest, iiifParser.canvasesInManifest(adManifest)
        );

        expect(structures.length).toEqual(3);
        expect(timespans).toEqual(structures);
        expect(markRoot).toBeFalsy();
        expect(hasCollapsibleStructure).toBeFalsy();

        const firstSection = structures[0];
        expect(firstSection).toEqual({
          canvasDuration: 660, canvasIndex: 1, duration: '11:00', homepage: '',
          id: 'https://example.com/manifest/ad-annotation/canvas/1#t=0,', isCanvas: true, isClickable: true,
          isEmpty: false, isRoot: false, isTitle: false, itemIndex: 1, items: [], label: 'Lunchroom Manners',
          metadata: [], rangeId: 'https://example.com/manifest/ad-annotation/canvas/1', summary: undefined,
          times: { start: 0, end: 0 }
        });

        const lastSection = structures[2];
        expect(lastSection).toEqual({
          canvasDuration: 572.034, canvasIndex: 3, duration: '09:32', homepage: '',
          id: 'https://example.com/manifest/ad-annotation/canvas/3#t=0,', isCanvas: true, isClickable: true,
          isEmpty: false, isRoot: false, isTitle: false, itemIndex: 3, items: [], label: 'Sample Video Example',
          metadata: [], rangeId: 'https://example.com/manifest/ad-annotation/canvas/3', summary: undefined,
          times: { start: 0, end: 0 }
        });
      });

      it('returns a single section for the only Canvas in Manifest (ToC) ', () => {
        const singleCanvasWoStructure = cloneDeep(singleCanvasManifest);
        delete singleCanvasWoStructure.structures;

        const { structures } = iiifParser.getStructureRanges(
          singleCanvasWoStructure, iiifParser.canvasesInManifest(singleCanvasWoStructure)
        );

        expect(structures.length).toEqual(1);
        expect(structures[0].isCanvas).toBeTruthy();
        expect(structures[0].label).toEqual('Section 1');
        expect(structures[0].isRoot).toBeFalsy();
        expect(structures[0].isClickable).toBeTruthy();
        expect(structures[0].times).toEqual({ start: 0, end: 0 });
        expect(structures[0].duration).toEqual('02:01:18');
      });

      it('marks empty sections for inaccessible Canvases as empty', () => {
        const manifestWoStructure = cloneDeep(manifest);
        delete manifestWoStructure.structures;

        const { structures } = iiifParser.getStructureRanges(
          manifestWoStructure, iiifParser.canvasesInManifest(manifestWoStructure)
        );

        expect(structures.length).toEqual(2);
        expect(structures[0].isEmpty).toBeFalsy();
        expect(structures[1].isEmpty).toBeTruthy();
      });

      it('returns a Canvas-level playlist item for each Canvas in playlist Manifest (ToC)', () => {
        const playlistWoStructure = cloneDeep(playlistManifest);
        delete playlistWoStructure.structures;

        const { structures } = iiifParser.getStructureRanges(
          playlistWoStructure, iiifParser.canvasesInManifest(playlistWoStructure), true
        );

        expect(structures).toHaveLength(6);
        expect(structures[0]).toEqual({
          canvasDuration: NaN, canvasIndex: 1, duration: "", isCanvas: true, isClickable: true,
          isEmpty: true, isRoot: false, isTitle: false, itemIndex: 1, items: [], label: "Restricted Item", metadata: [],
          homepage: "https://example.com/playlists/1?position=1", id: "http://example.com/playlists/1/canvas/1#t=0,",
          rangeId: "http://example.com/playlists/1/canvas/1", times: { end: NaN, start: 0 },
          summary: "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua"
        });

        expect(structures[4]).toEqual({
          canvasDuration: 662.037, canvasIndex: 5, duration: "00:05", isCanvas: true, isClickable: true,
          isEmpty: false, isRoot: false, isTitle: false, itemIndex: 5, items: [], label: "Volleyball for boys", metadata: [],
          homepage: "https://example.com/playlists/1?position=5", id: "http://example.com/playlists/1/canvas/5#t=35,",
          rangeId: "http://example.com/playlists/1/canvas/5", times: { end: 40, start: 35 },
          summary: "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua"
        });
      });
    });

    describe('when "structures" have behavior', () => {
      it('"no-nav" is present returns a Canvas-level section (ToC)', () => {
        const { structures, timespans, markRoot, hasCollapsibleStructure } =
          iiifParser.getStructureRanges(
            volleyballManifest,
            iiifParser.canvasesInManifest(volleyballManifest),
          );
        expect(structures).toHaveLength(1);
        expect(timespans).toHaveLength(1);
        expect(markRoot).toBeFalsy();
        expect(hasCollapsibleStructure).toBeFalsy();
        expect(structures[0]).toEqual({
          canvasDuration: 662.037, canvasIndex: 1, duration: '11:02', homepage: '',
          id: 'http://example.com/volleyball-for-boys/manifest/canvas/1#t=0,', isCanvas: true, isClickable: true,
          isEmpty: false, isRoot: false, isTitle: false, itemIndex: 1, items: [], label: 'Section 1',
          metadata: [], rangeId: 'http://example.com/volleyball-for-boys/manifest/canvas/1', summary: undefined,
          times: { start: 0, end: 0 }
        });
      });

      it('"thumbnail-nav" is present returns Canvas-level section (ToC)', () => {
        const { structures, timespans, markRoot, hasCollapsibleStructure } =
          iiifParser.getStructureRanges(
            singleSrcManifest,
            iiifParser.canvasesInManifest(singleSrcManifest),
          );
        expect(structures).toHaveLength(2);
        expect(timespans).toHaveLength(2);
        expect(markRoot).toBeFalsy();
        expect(hasCollapsibleStructure).toBeFalsy();

        expect(structures[0]).toEqual({
          canvasDuration: 572.034, canvasIndex: 1, duration: '09:32', homepage: '',
          id: 'https://example.com/sample/canvas/1#t=0,', isCanvas: true, isClickable: true,
          isEmpty: false, isRoot: false, isTitle: false, itemIndex: 1, items: [], label: 'Section 1',
          metadata: [], rangeId: 'https://example.com/sample/canvas/1', summary: undefined,
          times: { start: 0, end: 0 }
        });
      });
    });

    it('returns canvas summary with structure for playlist manifests', () => {
      const { structures, timespans } = iiifParser.getStructureRanges(
        playlistManifest,
        iiifParser.canvasesInManifest(playlistManifest),
        true,
      );
      expect(structures).toHaveLength(6);
      expect(timespans).toHaveLength(6);

      const firstStructCanvas = structures[2];
      expect(firstStructCanvas.label).toEqual('Playlist Item 1');
      expect(firstStructCanvas.summary).toEqual(
        'Clip from Volleyball for boys',
      );
      expect(firstStructCanvas.homepage).toEqual(
        'https://example.com/playlists/1?position=3',
      );
      expect(firstStructCanvas.items).toHaveLength(0);
      expect(firstStructCanvas.isCanvas).toBeTruthy();
      expect(firstStructCanvas.isEmpty).toBeFalsy();
      expect(firstStructCanvas.isTitle).toBeFalsy();
      expect(firstStructCanvas.rangeId).toEqual(
        'http://example.com/playlists/1/range/2',
      );
      expect(firstStructCanvas.id).toEqual(
        'http://example.com/playlists/1/canvas/3#t=0,',
      );
      expect(firstStructCanvas.isClickable).toBeTruthy();
      expect(firstStructCanvas.duration).toEqual('00:32');
      expect(firstStructCanvas.canvasDuration).toEqual(572.034);
      expect(firstStructCanvas.times).toEqual({ start: 0, end: 32 });
    });

    it('marks a timespan as not clickable when its times are out-of-range of Canvas duration', () => {
      const { structures, timespans } = iiifParser.getStructureRanges(
        outOfRangeManifest,
        iiifParser.canvasesInManifest(outOfRangeManifest),
      );
      expect(structures).toHaveLength(1);
      expect(timespans).toHaveLength(2);

      const inRangeTimespan = timespans[0];
      expect(inRangeTimespan.label).toEqual('In Range Timespan');
      expect(inRangeTimespan.times).toEqual({ start: 0, end: 150 });
      expect(inRangeTimespan.canvasDuration).toEqual(660);
      expect(inRangeTimespan.isClickable).toBeTruthy();

      const outOfRangeTimespan = timespans[1];
      expect(outOfRangeTimespan.label).toEqual('Out of Range Timespan');
      expect(outOfRangeTimespan.times).toEqual({ start: 670, end: 700 });
      expect(outOfRangeTimespan.canvasDuration).toEqual(660);
      expect(outOfRangeTimespan.isClickable).toBeFalsy();
    });

    describe('when mediafragment has times in hh:mm:ss format', () => {
      it('returns parsed times and duration for start and end times', () => {
        const { structures, timespans } = iiifParser.getStructureRanges(
          lunchroomManifest,
          iiifParser.canvasesInManifest(lunchroomManifest),
        );
        expect(structures).toHaveLength(1);
        expect(timespans).toHaveLength(13);

        const timespanWithStringMediaFrag = timespans[10];
        expect(timespanWithStringMediaFrag.label).toEqual(
          'Putting Things Away',
        );
        expect(timespanWithStringMediaFrag.items).toHaveLength(0);
        expect(timespanWithStringMediaFrag.isCanvas).toBeFalsy();
        expect(timespanWithStringMediaFrag.isEmpty).toBeFalsy();
        expect(timespanWithStringMediaFrag.isTitle).toBeFalsy();
        expect(timespanWithStringMediaFrag.rangeId).toEqual(
          'https://example.com/manifest/lunchroom_manners/range/2-3-2',
        );
        expect(timespanWithStringMediaFrag.id).toEqual(
          'https://example.com/manifest/lunchroom_manners/canvas/1#t=00:08:31,00:08:47',
        );
        expect(timespanWithStringMediaFrag.isClickable).toBeTruthy();
        expect(timespanWithStringMediaFrag.duration).toEqual('00:16');
        expect(timespanWithStringMediaFrag.canvasDuration).toEqual(660);
        expect(timespanWithStringMediaFrag.times).toEqual({
          start: 511,
          end: 527,
        });
      });

      it('with only start time, returns parsed times and duration', () => {
        const { structures, timespans } = iiifParser.getStructureRanges(
          lunchroomManifest,
          iiifParser.canvasesInManifest(lunchroomManifest),
        );
        expect(structures).toHaveLength(1);
        expect(timespans).toHaveLength(13);

        const timespanWithStringMediaFrag = timespans[12];
        expect(timespanWithStringMediaFrag.label).toEqual(
          'Lunchroom Manners 2',
        );
        expect(timespanWithStringMediaFrag.items).toHaveLength(0);
        expect(timespanWithStringMediaFrag.isCanvas).toBeTruthy();
        expect(timespanWithStringMediaFrag.isEmpty).toBeFalsy();
        expect(timespanWithStringMediaFrag.isTitle).toBeFalsy();
        expect(timespanWithStringMediaFrag.rangeId).toEqual(
          'https://example.com/manifest/lunchroom_manners/range/1',
        );
        expect(timespanWithStringMediaFrag.id).toEqual(
          'https://example.com/manifest/lunchroom_manners/canvas/2#t=00:00:00,',
        );
        expect(timespanWithStringMediaFrag.isClickable).toBeTruthy();
        expect(timespanWithStringMediaFrag.duration).toEqual('11:00');
        expect(timespanWithStringMediaFrag.canvasDuration).toEqual(660);
        expect(timespanWithStringMediaFrag.times).toEqual({ start: 0, end: 0 });
      });
    });

    it('returns parsed times and duration when mediafragment is in hh:mm:ss.ms format', () => {
      const { structures, timespans } = iiifParser.getStructureRanges(
        lunchroomManifest,
        iiifParser.canvasesInManifest(lunchroomManifest),
      );
      expect(structures).toHaveLength(1);
      expect(timespans).toHaveLength(13);

      const timespanWithStringMediaFrag = timespans[10];
      expect(timespanWithStringMediaFrag.label).toEqual('Putting Things Away');
      expect(timespanWithStringMediaFrag.items).toHaveLength(0);
      expect(timespanWithStringMediaFrag.isCanvas).toBeFalsy();
      expect(timespanWithStringMediaFrag.isEmpty).toBeFalsy();
      expect(timespanWithStringMediaFrag.isTitle).toBeFalsy();
      expect(timespanWithStringMediaFrag.rangeId).toEqual(
        'https://example.com/manifest/lunchroom_manners/range/2-3-2',
      );
      expect(timespanWithStringMediaFrag.id).toEqual(
        'https://example.com/manifest/lunchroom_manners/canvas/1#t=00:08:31,00:08:47',
      );
      expect(timespanWithStringMediaFrag.isClickable).toBeTruthy();
      expect(timespanWithStringMediaFrag.duration).toEqual('00:16');
      expect(timespanWithStringMediaFrag.canvasDuration).toEqual(660);
      expect(timespanWithStringMediaFrag.times).toEqual({
        start: 511,
        end: 527,
      });
    });

    it('returns parsed metadata for a Range', () => {
      const { structures } = iiifParser.getStructureRanges(
        rangeMetadataManifest,
        iiifParser.canvasesInManifest(rangeMetadataManifest),
      );
      const washingHands = structures[0].items[0].items[0];
      expect(washingHands.label).toEqual('Washing Hands');
      expect(washingHands.metadata).toHaveLength(2);
      expect(washingHands.metadata[0]).toEqual({
        label: 'The first metadata label for range 1-1',
        value: 'The first metadata value for range 1-1',
      });
      expect(washingHands.metadata[1]).toEqual({
        label: 'The second metadata label for range 1-1',
        value: 'The second metadata value for range 1-1',
      });
    });

    it('returns an empty array for a Range without metadata', () => {
      const { timespans } = iiifParser.getStructureRanges(
        rangeMetadataManifest,
        iiifParser.canvasesInManifest(rangeMetadataManifest),
      );
      const rinsingWell = timespans.find(
        (t) =>
          t.rangeId ===
          'https://example.com/manifest/lunchroom_manners/range/1-1-3',
      );
      expect(rinsingWell).toBeDefined();
      expect(rinsingWell.metadata).toEqual([]);
    });

    describe('with multi-part Range', () => {
      let timespans;

      beforeAll(() => {
        ({ timespans } = iiifParser.getStructureRanges(
          crossRangeManifest,
          iiifParser.canvasesInManifest(crossRangeManifest),
        ));
      });

      it('returns one item per Canvas part', () => {
        const parts = timespans.filter(
          (t) => t.label === 'Track spanning both sides',
        );
        expect(parts).toHaveLength(2);
      });

      it('returns each item per Canvas part with relevant information', () => {
        const parts = timespans.filter(
          (t) => t.label === 'Track spanning both sides',
        );
        expect(parts[0]).toMatchObject({
          id: 'http://example.com/multi-part-ranges/canvas/1#t=550,600',
          canvasIndex: 1,
          times: { start: 550, end: 600 },
          duration: '00:50',
          isMultiRange: true,
        });
        expect(parts[1]).toMatchObject({
          id: 'http://example.com/multi-part-ranges/canvas/2#t=0,100',
          canvasIndex: 2,
          times: { start: 0, end: 100 },
          duration: '01:40',
          isMultiRange: true,
        });
      });

      it('shares the same rangeId across Canvas parts in a single Range', () => {
        const parts = timespans.filter(
          (t) => t.label === 'Track spanning both sides',
        );
        expect(parts[0].rangeId).toEqual(parts[1].rangeId);
      });

      it('shares one itemIndex across Canvas parts', () => {
        const parts = timespans.filter(
          (t) => t.label === 'Track spanning both sides',
        );
        expect(parts[0].itemIndex).toEqual(parts[1].itemIndex);

        /* Item indices in timespans are in the order of 1,2,2, and 3 where,
        the two parts of the same Range share itemIndex 2. */
        expect(timespans.map((t) => t.itemIndex)).toEqual([1, 2, 2, 3]);
      });

      it('assigns Canvas parts a display index label with a letter', () => {
        const parts = timespans.filter(
          (t) => t.label === 'Track spanning both sides',
        );
        expect(parts[0].itemIndexLabel).toEqual('2a');
        expect(parts[1].itemIndexLabel).toEqual('2b');
      });

      it('does not set itemIndexLabel for a single Canvas part Range', () => {
        // First and last single Canvas items
        expect(timespans[0].itemIndexLabel).toBeUndefined();
        expect(timespans[3].itemIndexLabel).toBeUndefined();
      });

      it('doest not set "isMultiRange=true" flag for a single Canvas part Range', () => {
        // First and last single Canvas items
        expect(timespans[0].isMultiRange).toBeFalsy();
        expect(timespans[3].isMultiRange).toBeFalsy();
      });
    });

    it('uses the referenced Canvas\'s index for a part in a Range nested under another Canvas', () => {
      const { timespans } = iiifParser.getStructureRanges(
        crossRangeWithSwitchBack,
        iiifParser.canvasesInManifest(crossRangeWithSwitchBack));

      expect(timespans.length).toBe(4);
      expect(timespans[1].isMultiRange).toBeTruthy();
      expect(timespans[1].canvasIndex).toEqual(1);
      expect(timespans[2].isMultiRange).toBeTruthy();
      expect(timespans[2].canvasIndex).toEqual(2);
    });
  });

  describe('getSearchService()', () => {
    test('returns null for a manifest without services', () => {
      expect(iiifParser.getSearchService(singleCanvasManifest)).toBeNull();
    });

    test('returns an id for a manifest with manifest-level search service', () => {
      expect(iiifParser.getSearchService(lunchroomManifest)).toEqual(
        'http://example.com/manifest/search',
      );
    });

    test('returns an id for a manifest with canvas-level search service', () => {
      expect(iiifParser.getSearchService(manifest.items[0])).toEqual(
        'http://example.com/sample/transcript-annotation/canvas/1/search',
      );
    });

    test('returns null when service type is not equal to SearchService2', () => {
      expect(iiifParser.getSearchService(manifest.items[1])).toBeNull();
    });
  });

  describe('getAuthService()', () => {
    test('returns AuthProbeService2 for a given Canvas', () => {
      const result = iiifParser.getAuthService(authManifest.items[0]);
      expect(result).not.toBeNull();
      expect(result.version).toBe(2);
      expect(result.probe.type).toBe('AuthProbeService2');
      expect(result.accessService.type).toBe('AuthAccessService2');
      expect(result.accessService.profile).toBe('active');
      expect(result.tokenService.type).toBe('AuthAccessTokenService2');
      expect(result.logoutService.type).toBe('AuthLogoutService2');
      expect(result.restricted).toBe(false);
    });

    describe('returns null when a Canvas', () => {
      test('has no auth services', () => {
        const result = iiifParser.getAuthService(authManifest.items[1]);
        expect(result).toBeNull();
      });

      test('is undefined', () => {
        expect(iiifParser.getAuthService(undefined)).toBeNull();
      });

      test('has no annotation body services', () => {
        expect(
          iiifParser.getAuthService(singleCanvasManifest.items[0]),
        ).toBeNull();
      });
    });

    test('returns auth service from the first choice when Annotation body type="Choice"', () => {
      const result = iiifParser.getAuthService(authManifest.items[2]);
      expect(result).not.toBeNull();
      expect(result.version).toBe(2);
      expect(result.probe.type).toBe('AuthProbeService2');
      expect(result.accessService.profile).toBe('active');
      expect(result.tokenService.type).toBe('AuthAccessTokenService2');
    });

    test('returns auth service from the body object when Annotation body type in not "Choice"', () => {
      const result = iiifParser.getAuthService(authManifest.items[0]);
      expect(result).not.toBeNull();
      expect(result.probe.type).toBe('AuthProbeService2');
    });

    describe('returns restricted=true when', () => {
      test('auth service has no access service', () => {
        const result = iiifParser.getAuthService(authManifest.items[3]);
        expect(result).not.toBeNull();
        expect(result.restricted).toBe(true);
        expect(result.accessService).toBeNull();
      });

      test('access service has no token service', () => {
        const result = iiifParser.getAuthService(authManifest.items[4]);
        expect(result).not.toBeNull();
        expect(result.restricted).toBe(true);
        expect(result.tokenService).toBeNull();
      });
    });

    test('returns null when no service with type="AuthProbeService2" is in services', () => {
      const result = iiifParser.getAuthService(authManifest.items[6]);
      expect(result).toBeNull();
    });

    test('returns logoutService=null when no service with type="AuthLogoutService2" is in services', () => {
      const result = iiifParser.getAuthService(authManifest.items[3]);
      expect(result.logoutService).toBeNull();
    });

    describe('parses descriptive properties', () => {
      test('for errorHeading and errorNote from probe when provided', () => {
        const result = iiifParser.getAuthService(authManifest.items[0]);
        expect(result.probe.errorHeading).toBe('No access');
        expect(result.probe.errorNote).toBe(
          'You do not have permission to access this resource',
        );
      });

      test('for heading, note, confirmLable, and label from accessService when provided', () => {
        const result = iiifParser.getAuthService(authManifest.items[0]);
        expect(result.accessService.heading).toBe('Authentication Required');
        expect(result.accessService.note).toBe(
          'Please log in with your institution credentials',
        );
        expect(result.accessService.confirmLabel).toBe('Log in');
        expect(result.accessService.label).toBe(
          'Login to access restricted content',
        );
      });

      test('for heading and note from tokenService when provided', () => {
        const result = iiifParser.getAuthService(authManifest.items[0]);
        expect(result.tokenService.errorHeading).toBe(
          'Something went wrong with the token service',
        );
        expect(result.tokenService.errorNote).toBe(
          'Could not get a token. Please contact support.',
        );
      });

      test('for label from logoutService when provided', () => {
        const result = iiifParser.getAuthService(authManifest.items[0]);
        expect(result.logoutService.label).toBe('Log out from service');
      });
    });

    describe('uses hard-coded default values for descriptive properties', () => {
      test('for probe when not provided', () => {
        const result = iiifParser.getAuthService(authManifest.items[4]);
        expect(result.probe.errorHeading).toBe('Something went wrong');
        expect(result.probe.errorNote).toBe(
          'Could not confirm authorization with token.',
        );
      });

      test('for accessService when not provided', () => {
        const result = iiifParser.getAuthService(authManifest.items[4]);
        expect(result.accessService.confirmLabel).toBe('Log in');
        expect(result.accessService.label).toBe('Login');
        expect(result.accessService.heading).toBe('');
        expect(result.accessService.note).toBe('');
      });

      test('for tokenService when not provided', () => {
        const result = iiifParser.getAuthService(authManifest.items[2]);
        expect(result.tokenService.errorHeading).toBe('Authentication failed');
        expect(result.tokenService.errorNote).toBe(
          'Could not obtain an access token.',
        );
      });

      test('for logoutService when not provided', () => {
        const result = iiifParser.getAuthService(authManifest.items[2]);
        /* For logoutService, no default values are assigned for label, because the UI is
        conditionally rendered based on the existence of this value */
        expect(result.logoutService.label).toBe('');
      });
    });
  });

  describe('getWaveformResource()', () => {
    let waveformManifest;
    beforeEach(() => {
      // Reset the waveform data before each test
      waveformManifest = cloneDeep(waveformManifestRaw);
    });

    test('returns an empty array when Canvas is empty', () => {
      expect(iiifParser.getWaveformResource({})).toEqual([]);
    });

    test('returns an empty array when Canvas doesn\'t have both "seeAlso" and "accompanyingCanvas"', () => {
      expect(
        iiifParser.getWaveformResource(lunchroomManifest.items[0]),
      ).toEqual([]);
    });

    describe('when "seeAlso"', () => {
      test("doesn't include a recognized waveform format returns an empty array", () => {
        expect(
          iiifParser.getWaveformResource(waveformManifest.items[3]),
        ).toEqual([]);
      });

      test('has a .dat resource returns waveformType: "data" ', () => {
        const [waveform] = iiifParser.getWaveformResource(
          waveformManifest.items[2],
        );
        expect(waveform.waveformType).toBe('data');
        expect(waveform.id).toBe('http://example.com/waveform.dat');
        expect(waveform.source).toBe('seeAlso');
        expect(waveform.format).toBe('application/octet-stream');
      });

      test('has a .json resource returns waveformType: "data"', () => {
        const [waveform] = iiifParser.getWaveformResource(
          waveformManifest.items[0],
        );
        expect(waveform.waveformType).toBe('data');
        expect(waveform.source).toBe('seeAlso');
        expect(waveform.id).toBe('http://example.com/waveform.json');
        expect(waveform.format).toBe('application/json');
      });

      test('has a .png resource returns an empty array', () => {
        expect(
          iiifParser.getWaveformResource(waveformManifest.items[5]),
        ).toEqual([]);
      });

      test('has both dataset and image resources binary dataset takes precendence', () => {
        const [waveform] = iiifParser.getWaveformResource(
          waveformManifest.items[6],
        );
        expect(waveform.waveformType).toBe('data');
        expect(waveform.id).toBe('http://example.com/waveform.json');
      });
    });

    describe('resolves type using resource id extension when format is absent for', () => {
      test('a seeAlso resource', () => {
        const canvas = waveformManifest.items[0];
        canvas.seeAlso = [
          { id: 'http://example.com/waveform.dat', type: 'Dataset' },
        ];
        const [waveform] = iiifParser.getWaveformResource(canvas);
        expect(waveform.waveformType).toBe('data');
        expect(waveform.source).toBe('seeAlso');
        expect(waveform.id).toBe('http://example.com/waveform.dat');
        expect(waveform.format).toBe('application/octet-stream');
      });

      test('an accompanyingCanvas resource', () => {
        const canvas = waveformManifest.items[1];
        canvas.accompanyingCanvas.items[0].items[0].body = {
          id: 'http://example.com/waveform.png',
          type: 'Image',
          height: 200,
          width: 800,
        };
        const [waveform] = iiifParser.getWaveformResource(canvas);
        expect(waveform.waveformType).toBe('image');
        expect(waveform.source).toBe('accompanyingCanvas');
        expect(waveform.id).toBe('http://example.com/waveform.png');
        expect(waveform.format).toBe('image/png');
      });
    });

    describe('when "accompanyingCanvas"', () => {
      test('has a waveform image returns waveformType: "image"', () => {
        const [waveform] = iiifParser.getWaveformResource(
          waveformManifest.items[1],
        );
        expect(waveform.waveformType).toBe('image');
        expect(waveform.id).toBe('http://example.com/waveform.jpg');
        expect(waveform.format).toBe('image/jpeg');
        expect(waveform.source).toBe('accompanyingCanvas');
      });

      test('doesn\'t have text "waveform" in its label returns an empty array', () => {
        const canvas = waveformManifest.items[1];
        canvas.accompanyingCanvas.label = { en: ['Poster Image'] };
        expect(iiifParser.getWaveformResource(canvas)).toEqual([]);
      });
    });

    test('"seeAlso" takes precendence over "accompanyingCanvas" when both are present', () => {
      const [waveform] = iiifParser.getWaveformResource(
        waveformManifest.items[4],
      );
      expect(waveform.waveformType).toBe('data');
      expect(waveform.source).toBe('seeAlso');
    });

    test('returns an empty array when "accompanyingCanvas" is not an image with text "waveform" in label', () => {
      const canvas = waveformManifest.items[1];
      canvas.accompanyingCanvas = {
        id: 'http://example.com/waveform-example/canvas/2/accompanying',
        label: { en: ['WebVTT not a waveform'] },
        items: [
          {
            items: [
              { body: { id: 'https://example.com/text.vtt', type: 'Text' } },
            ],
          },
        ],
      };
      expect(iiifParser.getWaveformResource(canvas)).toEqual([]);
    });

    describe('for a multi-source Canvas', () => {
      test('returns an array of waveform resources for each Annotation in-order from their "seeAlso" properties', () => {
        const waveform = iiifParser.getWaveformResource(
          waveformManifest.items[7],
        );
        expect(Array.isArray(waveform)).toBe(true);
        expect(waveform).toHaveLength(2);
        expect(waveform[0]).toEqual(
          expect.objectContaining({
            id: 'https://example.com/waveform-side-1.json',
            waveformType: 'data',
            source: 'seeAlso',
            format: 'application/json',
          }),
        );
        expect(waveform[1]).toEqual(
          expect.objectContaining({
            id: 'https://example.com/waveform-side-2.dat',
            waveformType: 'data',
            source: 'seeAlso',
            format: 'application/octet-stream',
          }),
        );
      });

      test('omits invalid "seeAlso" waveform format in a source', () => {
        const waveform = iiifParser.getWaveformResource(
          waveformManifest.items[7],
        );
        expect(waveform).toHaveLength(2);
      });
    });
  });

  describe('getSequences()', () => {
    let originalWarn;
    beforeEach(() => {
      originalWarn = console.warn;
      console.warn = jest.fn();
    });
    afterEach(() => {
      console.warn = originalWarn;
    });

    test('returns sequences in the given order followed by Manifest order', () => {
      const sequences = iiifParser.getSequences(sequenceManifest, iiifParser.canvasesInManifest(sequenceManifest));
      expect(sequences).toEqual([
        {
          id: 'https://example.com/alternate-sequence-video/range/s1',
          label: 'Physical sequence', canvasOrder: [1, 0], isManifestOrder: false,
        },
        {
          id: 'https://example.com/alternate-sequence-video/range/s2',
          label: 'Author-intended sequence', canvasOrder: [0, 1], isManifestOrder: false,
        },
        { id: 'manifest-order', label: 'Manifest order', canvasOrder: [0, 1], isManifestOrder: true },
      ]);
    });

    test('returns an empty array without sequence Ranges', () => {
      const canvases = iiifParser.canvasesInManifest(lunchroomManifest);
      expect(iiifParser.getSequences(lunchroomManifest, canvases))
        .toEqual([]);
    });

    test('ignores sequence Ranges not at the root-level', () => {
      const canvases = iiifParser.canvasesInManifest(nestedSequenceRange);
      expect(iiifParser.getSequences(nestedSequenceRange, canvases)).toEqual([]);
    });

    test('skips unknown Canvases with a warning', () => {
      const canvases = iiifParser.canvasesInManifest(invalidSequenceRanges);
      const sequences = iiifParser.getSequences(invalidSequenceRanges, canvases);
      expect(sequences[1].canvasOrder).toEqual([0, 1]);
      expect(console.warn).toHaveBeenCalledTimes(1);
    });
  });
});
