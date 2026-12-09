import React from 'react';
import PropTypes from 'prop-types';
import { Video, VideoPlayer, VideoSkin } from '@videojs/react/video';
import { Audio, AudioPlayer, AudioSkin } from '@videojs/react/audio';
import { HlsJsVideo } from '@videojs/react/media/hlsjs-video';
import cx from 'classnames';
import '@videojs/react/video/skin.css';
import '@videojs/react/audio/skin.css';
import './RampV10Player.scss';

const HLS_TYPES = ['application/x-mpegURL', 'application/vnd.apple.mpegurl'];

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
 */
const RampV10Player = ({ sources = [], isVideo = true, poster, canvasIsEmpty = false, placeholderText }) => {
  const source = sources.find((s) => s.selected) ?? sources[0];

  const isHLSSource = ({ src = '', type = '' } = {}) => {
    return HLS_TYPES.includes(type.toLowerCase()) || /\.m3u8($|[?#])/i.test(src);
  };

  if (canvasIsEmpty || !source?.src) {
    return (
      <div className='ramp--videojs10-player__empty'>
        <p>{placeholderText || 'VideoJS 10 player is not ready'}</p>
      </div>
    );
  }

  const mediaProps = { src: source.src };

  return (
    <div className={cx(
      'ramp--videojs10-player',
      isVideo ? 'ramp--videojs10-player__video' : 'ramp--videojs10-player__audio'
    )}>
      {isVideo ? (
        <VideoPlayer key={source.src}>
          <VideoSkin>
            {isHLSSource(source)
              ? <HlsJsVideo {...mediaProps} poster={poster} />
              : <Video {...mediaProps} poster={poster} />
            }
          </VideoSkin>
        </VideoPlayer>
      ) : (
        <AudioPlayer key={source.src}>
          <AudioSkin>
            {isHLSSource(source)
              ? <HlsJsVideo className='ramp--videojs10-player__hls-audio' {...mediaProps} />
              : <Audio {...mediaProps} />
            }
          </AudioSkin>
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
  placeholderText: PropTypes.string
};

export default RampV10Player;
