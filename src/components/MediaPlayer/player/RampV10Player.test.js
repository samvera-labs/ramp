import React from 'react';
import { render, screen } from '@testing-library/react';
import RampV10Player from './RampV10Player';

const MP4 = { src: 'https://example.com/high.mp4', type: 'video/mp4', label: 'High' };
const MP3 = { src: 'https://example.com/audio.mp4', type: 'audio/mp4', label: 'High' };
const HLS = { src: 'https://example.com/stream.m3u8', type: 'application/x-mpegURL', label: 'auto' };

describe('RampV10Player', () => {
  test('renders not-ready text when there are no source files', () => {
    render(<RampV10Player sources={[]} />);
    expect(screen.queryByTestId('v10-player-placeholder')).toBeInTheDocument();
    expect(screen.getByTestId('v10-player-placeholder').textContent)
      .toBe('VideoJS 10 player is not ready');
  });

  test('renders not-ready text when Canvas is empty', () => {
    render(<RampV10Player canvasIsEmpty={true} sources={[MP4]} />);
    expect(screen.queryByTestId('v10-player-placeholder')).toBeInTheDocument();
    expect(screen.getByTestId('v10-player-placeholder').textContent)
      .toBe('VideoJS 10 player is not ready');
  });

  test('renders given placeholderText when there are no source files', () => {
    render(<RampV10Player sources={[]} placeholderText='No source files.' />);
    expect(screen.queryByTestId('v10-player-placeholder')).toBeInTheDocument();
    expect(screen.getByTestId('v10-player-placeholder').textContent)
      .toBe('No source files.');
  });

  describe('media element', () => {
    test('renders a video element for a video source', () => {
      render(<RampV10Player sources={[MP4]} isVideo={true} />);
      expect(screen.queryByTestId('v10-player')).toBeInTheDocument();
      expect(screen.getByTestId('v10-player')).toHaveAttribute('data-media', 'video');
      const media = screen.getByTestId('v10-media-element');
      expect(media.tagName).toBe('VIDEO');
      expect(media).toHaveAttribute('crossorigin', 'anonymous');
    });

    test('renders an audio element for an audio source', () => {
      render(<RampV10Player sources={[MP3]} isVideo={false} />);
      expect(screen.getByTestId('v10-player')).toHaveAttribute('data-media', 'audio');
      expect(screen.getByTestId('v10-media-element').tagName).toBe('AUDIO');
    });

    test('uses the HLSJSVideo for a video HLS source', () => {
      render(<RampV10Player sources={[HLS]} isVideo={true} />);
      expect(screen.getByTestId('v10-player')).toHaveAttribute('data-media', 'video');
      expect(screen.getByTestId('v10-media-element').tagName).toBe('VIDEO');
    });

    test('uses the HLSJSVideo for an audio HLS source', () => {
      render(<RampV10Player sources={[HLS]} isVideo={false} />);
      expect(screen.getByTestId('v10-player')).toHaveAttribute('data-media', 'audio');
      expect(screen.getByTestId('v10-media-element').tagName).toBe('VIDEO');
      expect(document.querySelector('.ramp--videojs10-player__hls-audio')).toBeInTheDocument();
    });

    test('uses the selected source', () => {
      const sources = [MP4, { ...MP4, src: 'https://example.com/low.mp4', label: 'Low', selected: true }];
      render(<RampV10Player sources={sources} isVideo={true} />);
      const media = screen.getByTestId('v10-media-element');
      expect(screen.getByTestId('v10-media-element').tagName).toBe('VIDEO');
      expect(media.getAttribute('src') ?? media.src).toContain('low.mp4');
    });

    test('uses withCredentials prop', () => {
      render(<RampV10Player sources={[MP3]} isVideo={false} withCredentials={true} />);
      const media = screen.getByTestId('v10-media-element');
      expect(screen.getByTestId('v10-media-element').tagName).toBe('AUDIO');
      expect(media).toHaveAttribute('crossorigin', 'use-credentials');
    });
  });
});
