/**
 * VideoJS version agnostic playback store. This acts as a bridge between the
 * different VideoJS versioned players and Ramp's internal state management.
 */
export const INIT_PLAYBACK_STATE = {
  canvasTime: 0,
  mediaTime: 0,
  duration: 0,
  paused: true,
  ended: false,
  isReady: false
};

export const createRampPlaybackStore = () => {
  let playback_state = INIT_PLAYBACK_STATE;
  let adapter = null;

  return {
    getPlaybackState: () => playback_state,
    publish(partial) {
      const changed = Object.keys(partial)
        .some((key) => !Object.is(playback_state[key], partial[key]));
      if (!changed) return;
      playback_state = { ...playback_state, ...partial };
    },
    reset() {
      if (playback_state === INIT_PLAYBACK_STATE) return;
      playback_state = INIT_PLAYBACK_STATE;
    },
    setAdapter(a) { adapter = a ?? null; },
    getAdapter: () => adapter,
  };
};

export const rampPlaybackStore = createRampPlaybackStore();
