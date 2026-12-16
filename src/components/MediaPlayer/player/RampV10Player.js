import React, { useEffect } from 'react';
import PropTypes from 'prop-types';
import { usePlayer } from '@videojs/react';
import { Video, VideoPlayer, VideoSkin } from '@videojs/react/video';
import { Audio, AudioPlayer, AudioSkin } from '@videojs/react/audio';
import { HlsJsVideo } from '@videojs/react/media/hlsjs-video';
import { rampPlaybackStore } from '@Services/player/ramp-playback-store';
import cx from 'classnames';
import '@videojs/react/video/skin.css';
import '@videojs/react/audio/skin.css';
import './RampV10Player.scss';

const PUBLISH_STEP = 0.25;

const HLS_TYPES = ['application/x-mpegURL', 'application/vnd.apple.mpegurl'];

export const isHLSSource = ({ src = '', type = '' } = {}) => {
  return HLS_TYPES.includes(type.toLowerCase()) || /\.m3u8($|[?#])/i.test(src);
};

export function VideoJSStateBridge({ store = rampPlaybackStore }) {
  const currentTime = usePlayer((s) => s.currentTime ?? 0);
  const duration = usePlayer((s) => s.duration ?? 0);
  const paused = usePlayer((s) => s.paused ?? true);
  const ended = usePlayer((s) => s.ended ?? false);
  const play = usePlayer((s) => s.play);
  const pause = usePlayer((s) => s.pause);
  const seek = usePlayer((s) => s.seek);

  useEffect(() => {
    const prevState = store.getPlaybackState();

    /* Only set the time in shared store if the player is paused/ended/the currentTime
    moved past the publish time step */
    const setTime = paused || ended
      || Math.abs(currentTime - prevState.mediaTime) >= PUBLISH_STEP;

    store.publish({
      paused, ended, duration: Number.isFinite(duration) ? duration : 0,
      isReady: duration > 0,
      ...(setTime && { mediaTime: currentTime, canvasTime: currentTime })
    });
  }, [currentTime, duration, paused, ended]);

  /* Update common playback state adapter wiring the VideoJS instance methods
  to state, so that they can be invoked via state. */
  useEffect(() => {
    store.setAdapter({
      play: () => play?.(),
      pause: () => pause?.(),
      seekMedia: (time) => seek?.(time)
    });
  }, [play, pause, seek]);

  // Cleanup on unmount
  useEffect(() => {
    store.setAdapter(null);
    store.reset();
  }, []);

  return null;
}

VideoJSStateBridge.propTypes = {
  store: PropTypes.shape({
    getPlaybackState: PropTypes.func.isRequired,
    publish: PropTypes.func.isRequired,
    reset: PropTypes.func.isRequired,
    setAdapter: PropTypes.func.isRequired
  })
};

/**
 * VideoJS 10 player component using @videojs/react package. This is a preview implementation of
 * the latest version, which is built in parallel with the existing VideoJS 8 player. Once VideoJS
 * 8 -> 10 migration is complete, this component will replace the existing VideoJS 8 player.
 * @param {Object} param0 
 * @param {Array} props.sources
 * @param {Boolean} props.isVideo
 * @param {String} props.poster
 * @param {Boolean} props.canvasIsEmpty
 * @param {String} props.placeholderText
 * @param {Boolean} props.withCredentials
 */
const RampV10Player = ({ sources = [], isVideo = true, poster, canvasIsEmpty = false, placeholderText, withCredentials }) => {
  const source = sources.find((s) => s.selected) ?? sources[0];

  const isHLSSource = ({ src = '', type = '' } = {}) => {
    return HLS_TYPES.includes(type.toLowerCase()) || /\.m3u8($|[?#])/i.test(src);
  };

  if (canvasIsEmpty || !source?.src) {
    return (
      <div className='ramp--videojs10-player__empty' data-testid='v10-player-placeholder'>
        <p>{placeholderText || 'VideoJS 10 player is not ready'}</p>
      </div>
    );
  }

  const mediaProps = {
    src: source.src,
    crossOrigin: withCredentials ? 'use-credentials' : 'anonymous',
    'data-testid': 'v10-media-element',
  };

  const stateBridge = <VideoJSStateBridge />;

  return (
    <div className={cx(
      'ramp--videojs10-player',
      isVideo ? 'ramp--videojs10-player__video' : 'ramp--videojs10-player__audio'
    )} data-testid='v10-player' data-media={isVideo ? 'video' : 'audio'}>
      {isVideo ? (
        <VideoPlayer key={source.src}>
          <VideoSkin>
            {isHLSSource(source)
              ? <HlsJsVideo {...mediaProps} poster={poster} />
              : <Video {...mediaProps} poster={poster} />
            }
          </VideoSkin>
          {stateBridge}
        </VideoPlayer>
      ) : (
        <AudioPlayer key={source.src}>
          <AudioSkin>
            {isHLSSource(source)
              ? <HlsJsVideo className='ramp--videojs10-player__hls-audio' {...mediaProps} />
              : <Audio {...mediaProps} />
            }
          </AudioSkin>
          {stateBridge}
        </AudioPlayer>
      )}
    </div>
  );
};

RampV10Player.propTypes = {
  sources: PropTypes.arrayOf(PropTypes.shape({
    src: PropTypes.string.isRequired,
    type: PropTypes.string,
    selected: PropTypes.bool
  })),
  isVideo: PropTypes.bool,
  poster: PropTypes.string,
  canvasIsEmpty: PropTypes.bool,
  placeholderText: PropTypes.string,
  withCredentials: PropTypes.bool,
};

export default RampV10Player;
