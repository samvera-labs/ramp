import { useEffect, useState } from 'react';
import IIIFPlayer from '../../components/IIIFPlayer/IIIFPlayer';
import MediaPlayer from '../../components/MediaPlayer/MediaPlayer';
import StructuredNavigation from '../../components/StructuredNavigation/StructuredNavigation';
import AutoAdvanceToggle from '../../components/AutoAdvanceToggle/AutoAdvanceToggle';
import { useCanvasIndex } from '../../services/hooks/useCanvasIndex';
import config from '../../../env.js';
import mdxDoc from './UseCanvasIndex.mdx';

export default {
  title: 'Hooks/useCanvasIndex',
  tags: ['no-addon-panel'],
  parameters: {
    docs: {
      page: mdxDoc,
    },
  },
};

// Sample external React component using the exported React hook that 
const CanvasIndexChanges = () => {
  const { canvasIndex } = useCanvasIndex();
  const [memory, setMemory] = useState([]);

  // Keep track of the previous Canvas changes for the demo
  useEffect(() => {
    setMemory((h) => [...h, canvasIndex]);
  }, [canvasIndex]);

  return (
    <p style={{ paddingTop: '1em' }}>
      Now playing Canvas index: <strong>{canvasIndex}</strong> |
      Canvas change history: {memory.join(' > ')}
    </p>
  );
};

export const Default = {
  tags: ['!dev'], // Remove this story from side-panel and only display in docs
  render: ({ manifestUrl }) => (
    <div style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <IIIFPlayer manifestUrl={manifestUrl}>
        <MediaPlayer />
        <CanvasIndexChanges />
        <StructuredNavigation />
      </IIIFPlayer>
    </div>
  ),
  args: {
    manifestUrl: `${config.url}/storybook-manifests/${config.env}/multi-canvas-manifest.json`,
  },
};

// Common Manifest and non-first Canvas URLs
const MANIFEST_URL = `${config.url}/storybook-manifests/${config.env}/multi-canvas-manifest.json`;
const CANVAS_2_URL = `${config.url}/storybook-manifests/${config.env}/multi-canvas-manifest/canvas/2`;

export const StructuredNavigationSelection = {
  name: 'Using structure navigation',
  render: () => (
    <div style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <p>The example below loads a Manifest with three Canvases: <code>"Lunchroom Manners" (index 0)</code>,
        <code>"Volleyball for Boys" (index 1)</code>, and <code>"Lunchroom Manners II" (index 2)</code>.</p>
      <p>Select <code>"There will be Cake"</code> (references a time-point on last Canvas)
        or <code>"Volleyball for Boys"</code> section (on second Canvas).</p>
      <IIIFPlayer manifestUrl={MANIFEST_URL}>
        <MediaPlayer />
        <CanvasIndexChanges />
        <StructuredNavigation />
      </IIIFPlayer>
    </div>
  )
};

export const PreviousNextButtons = {
  name: 'Using previous/next buttons in MediaPlayer',
  render: () => (
    <div style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <p>The example below loads a Manifest with three Canvases: <code>"Lunchroom Manners" (index 0)</code>,
        <code>"Volleyball for Boys" (index 1)</code>, and <code>"Lunchroom Manners II" (index 2)</code>.</p>
      <p>Use the previous/next buttons in the player's control bar to switch back-and-forth between Canvases.</p>
      <IIIFPlayer manifestUrl={MANIFEST_URL}>
        <MediaPlayer />
        <CanvasIndexChanges />
      </IIIFPlayer>
    </div>
  )
};

export const AutoAdvance = {
  name: 'Auto-advance at the end of a Canvas',
  render: () => (
    <div style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <p>The player is loaded with its current time set to ~10 seconds before its end. Press
        play with auto-advance toggled ON so that, the player moves to the second Canvas once
        the media ends.</p>
      <IIIFPlayer manifestUrl={MANIFEST_URL} startCanvasTime={562}>
        <MediaPlayer />
        <AutoAdvanceToggle />
        <CanvasIndexChanges />
      </IIIFPlayer>
    </div>
  )
};

export const StartCanvas = {
  name: 'With start Canvas set on IIIFPlayer',
  render: () => (
    <div style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <p>The example below loads a Manifest with three Canvases: <code>"Lunchroom Manners" (index 0)</code>,
        <code>"Volleyball for Boys" (index 1)</code>, and <code>"Lunchroom Manners II" (index 2)</code>.</p>
      <p><code>IIIFPlayer</code> is loaded with <code>startCanvasId</code> prop value set to the second Canvas
        in the Manifest. On load, Ramp switches to the second Canvas automatically.</p>
      <IIIFPlayer manifestUrl={MANIFEST_URL} startCanvasId={CANVAS_2_URL}>
        <MediaPlayer />
        <CanvasIndexChanges />
      </IIIFPlayer>
    </div>
  )
};

// Setup localStorage saved playback position for Canvas 2 at 0:30 time mark
const seSavedPosition = () => {
  let cache = [];
  try {
    cache = JSON.parse(localStorage.getItem('playbackPositions')) || [];
  } catch {
    cache = [];
  }
  const entry = { key: MANIFEST_URL, value: { canvasURL: CANVAS_2_URL, time: 30, savedAt: Date.now() } };
  localStorage.setItem(
    'playbackPositions',
    JSON.stringify([entry, ...cache.filter((e) => e.key !== MANIFEST_URL)])
  );
  return {};
};

export const ResumeSavedPosition = {
  name: 'With saved playback position',
  loaders: [seSavedPosition],
  render: () => (
    <div style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <p>The example below loads a Manifest with three Canvases: <code>"Lunchroom Manners" (index 0)</code>,
        <code>"Volleyball for Boys" (index 1)</code>, and <code>"Lunchroom Manners II" (index 2)</code>.</p>
      <p>Before the page is rendered, a sample playback position at 0:30 on the second Canvas is saved to your
        brower's <code>localStorage</code>. On load, Ramp switches to the second Canvas automatically and
        displays the resume playback modal.</p>
      <IIIFPlayer manifestUrl={MANIFEST_URL}>
        <MediaPlayer resumeCache={{ enable: true }} />
        <CanvasIndexChanges />
      </IIIFPlayer>
    </div>
  )
};
