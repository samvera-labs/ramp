import React from 'react';
import '@testing-library/jest-dom';

// Mocking MutationObserver for Transcript component unit tests
global.MutationObserver = class MutationObserver {
  constructor() { }

  disconnect() {
    return null;
  }

  observe() {
    return null;
  }

  takeRecords() {
    return null;
  }

  unobserve() {
    return null;
  }
};

if (typeof window.HTMLElement.prototype.scrollIntoView !== 'function') {
  // jsdom doesn't implement this currently so we'll need to stub it out
  window.HTMLElement.prototype.scrollIntoView = () => { /* noop; */ };
}

/*-------Setup test suite for testing VideoJS 10 related code -------*/

// VideoJS 10 preview gate for test suite
global.__RAMP_V10__ = true;

// Helper function to create mock components for VideoJS 10
const createMockComponent = (name, media) => {
  const MockComponent = ({ children, ...props }) => (
    media === 'video' || media === 'hls'
      ? (
        <video data-testid={`mock-v10-${name}`} {...props} data-media={media}>
          {children}
        </video>
      ) : (
        <audio data-testid={`mock-v10-${name}`} {...props} data-media={media}>
          {children}
        </audio>
      )
  );
  MockComponent.displayName = name;
  return MockComponent;
};

// Mock '@videojs/react'
jest.mock('@videojs/react', () => ({
  usePlayer: jest.fn(() => ({
    currentTime: jest.fn(),
    duration: jest.fn(),
    paused: jest.fn(() => { return true; }),
    ended: jest.fn(() => { return false; }),
    play: jest.fn(),
    pause: jest.fn(),
    seek: jest.fn(),
  }))
}));

// Mock '@videojs/react/video'
jest.mock('@videojs/react/video', () => ({
  __esModule: true,
  Video: createMockComponent('Video', 'video'),
  VideoPlayer: createMockComponent('VideoPlayer', 'video'),
  VideoSkin: createMockComponent('VideoSkin'),
}));

// Mock '@videojs/react/audio'
jest.mock('@videojs/react/audio', () => ({
  __esModule: true,
  Audio: createMockComponent('Audio'),
  AudioPlayer: createMockComponent('AudioPlayer'),
  AudioSkin: createMockComponent('AudioSkin'),
}));

// Mock '@videojs/react/media/hlsjs-video'
jest.mock('@videojs/react/media/hlsjs-video', () => ({
  __esModule: true,
  HlsJsVideo: createMockComponent('HlsJsVideo', 'hls'),
}));
