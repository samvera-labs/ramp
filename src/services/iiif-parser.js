import { parseManifest } from 'manifesto.js';
import mimeTypes from 'mime-types';
import {
  checkSrcRange,
  GENERIC_EMPTY_MANIFEST_MESSAGE,
  GENERIC_ERROR_MESSAGE,
  getAnnotations,
  getLabelValue,
  getMediaFragment,
  getWaveformType,
  parseResourceAnnotations,
  setCanvasMessageTimeout,
  timeToHHmmss,
  identifyMachineGen,
  isSequenceRange,
  sanitizeHTML,
  wrapSequenceCanvases
} from './utility-helpers';
import { getAccompanyingProp, getPlaceholderProp, hasMotivation } from './iiif-version-parser';

// Do not build structures for the following 'Range' behaviors:
// Reference: https://iiif.io/api/presentation/3.0/#behavior
const NO_DISPLAY_STRUCTURE_BEHAVIORS = ['no-nav', 'thumbnail-nav'];

/**
 * Get all the canvases in manifest with related information
 * @function IIIFParser#canvasesInManifest
 * @param {Object} manifest
 * @param {Number} version Presentation API version of the Manifest
 * @return {Array} array of canvas IDs in manifest
 **/
export function canvasesInManifest(manifest, version = '3') {
  let canvasesInfo = [];
  try {
    if (!manifest?.items) {
      console.error(
        'iiif-parser -> canvasesInManifest() -> no canvases were found in Manifest'
      );
      throw new Error(GENERIC_ERROR_MESSAGE);
    } else {
      const canvases = manifest.items;
      canvases.map((canvas, index) => {
        let summary = undefined;
        if (canvas.summary && canvas.summary != undefined) {
          summary = getLabelValue(canvas.summary);
        }
        let homepage = undefined;
        if (canvas.homepage && canvas.homepage.length > 0) {
          homepage = canvas.homepage[0].id;
        }
        let canvasJSON = {
          canvasIndex: index,
          canvasId: canvas.id,
          canvasURL: canvas.id.split('#t=')[0],
          searchService: getSearchService(canvas),
          authService: getAuthService(canvas),
          waveform: getWaveformResource(canvas, version)
        };
        try {
          let isEmpty = true;
          const canvasItems = canvas.items[0]?.items;
          let source = '';
          if (canvasItems?.length > 0) {
            const body = canvasItems[0].body;
            if (body.items?.length > 0) {
              source = body.items[0].id;
            } else if (Object.keys(body)?.length != 0 && body.id) {
              source = body.id;
            }
          }
          const canvasDuration = Number(canvas.duration);
          let timeFragment;
          if (source != '') {
            timeFragment = getMediaFragment(source, canvasDuration);
            isEmpty = false;
          }
          const canvasLabel = getLabelValue(canvas.label) || `Section ${index + 1}`;
          canvasesInfo.push({
            ...canvasJSON,
            duration: canvasDuration,
            range: timeFragment === undefined ? { start: 0, end: canvasDuration } : timeFragment,
            isEmpty, summary,
            homepage: homepage || '',
            label: canvasLabel
          });
        } catch (error) {
          canvasesInfo.push({
            ...canvasJSON,
            duration: canvas.duration || 0,
            range: undefined, // set range to undefined, use this check to set duration in UI
            isEmpty: true,
            summary: summary,
            homepage: homepage || '',
            label: getLabelValue(canvas.label) || `Section ${index + 1}`
          });
        }
      });
      return canvasesInfo;
    }
  }
  catch (error) {
    throw error;
  }
}

/**
 * Get sources and media type for a given canvas
 * If there are no items, an error is returned (user facing error)
 * @function IIIFParser#getMediaInfo
 * @param {Object} obj
 * @param {Object} obj.manifest IIIF Manifest
 * @param {Number} obj.canvasIndex Index of the current canvas in manifest
 * @param {Number} obj.startTime Custom start time if exists, defaulted to 0
 * @param {Number} obj.srcIndex Index of the resource in active canvas
 * @param {Boolean} obj.isPlaylist
 * @param {String} obj.version Presentation API version of the Manifest
 * @returns {Object} { sources, tracks, targets, isMultiSource, error, mediaType }
 */
export function getMediaInfo({ manifest, canvasIndex, startTime, srcIndex = 0, isPlaylist = false, version = '3' }) {
  let canvas = null;
  let sources, tracks = [];
  let info = {
    sources: [],
    tracks: [],
    canvasTargets: [],
  };

  // return empty object when canvasIndex is undefined
  if (canvasIndex === undefined || canvasIndex < 0) {
    return {
      ...info,
      error: 'Error fetching content'
    };
  }

  // return an error when the given Manifest doesn't have any Canvas(es)
  const canvases = manifest.items;
  if (canvases?.length == 0) {
    return {
      ...info,
      poster: GENERIC_EMPTY_MANIFEST_MESSAGE,
    };
  }

  // Get the canvas with the given canvasIndex
  try {
    canvas = canvases[canvasIndex];
    const annotations = canvas.annotations;

    if (canvas === undefined) {
      console.error(
        'iiif-parser -> getMediaInfo() -> canvas undefined  -> ', canvasIndex
      );
      throw new Error(GENERIC_ERROR_MESSAGE);
    }
    const duration = Number(canvas.duration);

    // Read painting resources from annotations
    const { resources, canvasTargets, isMultiSource, error, poster } = parseResourceAnnotations({
      annotation: canvas, duration, motivation: 'painting', start: startTime, isPlaylist, version
    });

    // Set default src to auto
    sources = setDefaultSrc(resources, isMultiSource, srcIndex);

    // Read supplementing resources fom annotations
    const supplementingRes = parseResourceAnnotations({
      annotation: annotations, duration, motivation: 'supplementing', version
    });

    const allSupplementing = supplementingRes ? supplementingRes.resources : [];
    const audioDescTracks = allSupplementing.filter(t => t.kind === 'descriptions');
    tracks = allSupplementing.filter(t => t.kind !== 'descriptions');

    const mediaInfo = {
      sources,
      tracks,
      audioDescTracks,
      canvasTargets,
      isMultiSource,
      error,
      poster,
    };

    if (mediaInfo.error) {
      return { ...mediaInfo };
    } else {
      // Get media type
      let allTypes = mediaInfo.sources.map((q) => q.kind);
      const mediaType = setMediaType(allTypes);
      return {
        ...mediaInfo,
        error: null,
        mediaType,
      };
    }
  } catch (error) {
    throw error;
  }
}

/**
 * Mark the default src file when multiple src files are present
 * @function IIIFParser#setDefaultSrc
 * @param {Array} sources source file information in canvas
 * @returns {Array} source information with one src marked as default
 */
function setDefaultSrc(sources, isMultiSource, srcIndex) {
  let isSelected = false;
  if (sources.length === 0) {
    return [];
  }
  // Mark source with quality label 'auto' as selected source
  if (!isMultiSource) {
    for (let s of sources) {
      if (s.label == 'auto' && !isSelected) {
        isSelected = true;
        s.selected = true;
      }
    }
    // Mark first source as selected when 'auto' quality is not present
    if (!isSelected) {
      sources[0].selected = true;
    }
  } else {
    sources[srcIndex].selected = true;
  }

  return sources;
}

function setMediaType(types) {
  let uniqueTypes = types.filter((t, index) => {
    return types.indexOf(t) === index;
  });
  // Default type if there are different types
  const mediaType =
    uniqueTypes.length === 1 ? uniqueTypes[0].toLowerCase() : 'video';
  return mediaType;
}

/**
 * Get the canvas ID from the URI by stripping away the timefragment
 * information
 * @function IIIFParser#getCanvasId
 * @param {String} uri URI of the item clicked in structure
 * @return {String}
 */
export function getCanvasId(uri) {
  if (uri) {
    return uri.split('#t=')[0];
  }
}

/**
 * Get placeholderCanvas(3.0)/placeholderContainer(4.0) value for images and text messages
 * @function IIIFParser#getPlaceholderResource
 * @param {Object} annotation IIIF Annotation object
 * @param {Boolean} isPoster flag to indicate whether text/image
 * @param {String} version Presentation API version of the Manifest
 * @return {String}
 */
export function getPlaceholderResource(annotation, isPoster = false, version = '3') {
  let placeholder;
  try {
    let placeholderResource = annotation[getPlaceholderProp(version)];
    if (placeholderResource && placeholderResource != undefined) {
      let items = placeholderResource.items[0].items;
      if (items?.length > 0 && items[0].body != undefined
        && hasMotivation(items[0].motivation, 'painting')) {
        const body = items[0].body;
        if (isPoster) {
          placeholder = body.id;
        } else {
          placeholder = getLabelValue(body.label) || 'This item cannot be played.';
          setCanvasMessageTimeout(placeholderResource.duration);
        }
        return placeholder;
      }
    } else if (!isPoster) {
      const errMsgRes = version == '4' ? 'placeholderContainer' : 'placeholderCanvas';
      console.error(
        `iiif-parser -> getPlaceholderResource() -> ${errMsgRes} property not defined`
      );
      return 'This item cannot be played.';
    } else {
      return null;
    }
  } catch (error) {
    throw error;
  }
}

/**
 * Parse 'start' property in manifest if it is given, or use
 * startCanvasId and startCanvasTime props in IIIFPlayer component
 * to set the starting Canvas and time in Ramp on initialization
 * In the spec there are 2 ways to specify 'start' property:
 * https://iiif.io/api/presentation/3.0/#start
 * Cookbook recipe for reference: https://iiif.io/api/cookbook/recipe/0015-start/
 * @function IIIFParser#getCustomStart
 * @param {Object} manifest
 * @param {String} startCanvasId from IIIFPlayer props
 * @param {Number} startCanvasTime from IIIFPlayer props
 * @returns {Object}
 */
export function getCustomStart(manifest, startCanvasId, startCanvasTime) {
  let manifestStartProp = manifest.start;
  let startProp = {};
  let currentCanvasIndex = 0;
  // When none of the variable are set, return default values all set to zero
  if (!manifestStartProp && startCanvasId === undefined && startCanvasTime === undefined) {
    return { type: 'C', canvas: currentCanvasIndex, time: 0, isDefault: true };
  } else if (startCanvasId != undefined || startCanvasTime != undefined) {
    // Read user specified props from IIIFPlayer component
    startProp = {
      id: startCanvasId,
      selector: { type: 'PointSelector', t: startCanvasTime === undefined ? 0 : startCanvasTime },
      type: startCanvasTime === undefined ? 'Canvas' : 'SpecificResource'
    };
    // Set source property in the object for SpecificResource type
    if (startCanvasTime != undefined) startProp.source = startCanvasId;
  } else if (manifestStartProp) {
    // Read 'start' property in Manifest when it exitsts
    startProp = manifestStartProp;
  }

  const canvases = canvasesInManifest(manifest);
  // Map given information in start property or user props to
  // Canvas information in the given Manifest
  let getCanvasInfo = (canvasId, type, time) => {
    let startTime = time;
    let currentIndex = 0;

    if (canvases && canvases?.length > 0) {
      if (canvasId) {
        currentIndex = canvases.findIndex((c) => c.canvasId === canvasId);
        if (currentIndex === undefined || currentIndex < 0) {
          console.warn('Given Canvas was not found in Manifest, ', startCanvasId);
          startTime = 0;
          currentIndex = 0;
        } else {
          const currentCanvas = canvases[currentIndex];
          if (currentCanvas.range != undefined && type === 'SpecificResource') {
            const { start, end } = currentCanvas.range;
            if (!(time >= start && time <= end)) {
              console.warn('Given start time is not within Canvas duration, ', startCanvasTime);
              startTime = 0;
            }
          }
        }
      }
    } else {
      console.warn('No Canvases in given Manifest');
      startTime = 0;
    }
    return { currentIndex, startTime };
  };
  if (startProp != undefined) {
    let canvasInfo = {};
    switch (startProp.type) {
      case 'Canvas':
        canvasInfo = getCanvasInfo(startProp.id, startProp.type, 0);
        return { type: 'C', canvas: canvasInfo.currentIndex, time: canvasInfo.startTime };
      case 'SpecificResource':
        let customStart = startProp.selector.t;
        canvasInfo = getCanvasInfo(startProp.source, startProp.type, customStart);
        return { type: 'SR', canvas: canvasInfo.currentIndex, time: canvasInfo.startTime };
    }
  }
}

/**
 * Build a JSON object with file information parsed from Manifest
 * @param {String} format file format
 * @param {Object} labelInput language map from Manifest for file label
 * @param {String} id 
 * @returns {Object} { id, label, filename, fileExt, isMachineGen }
 */
function buildFileInfo(format, labelInput, id) {
  /**
   * Convert 'text/srt' => 'application/x-subrip' for mime-types lookup for
   * valid extension, as mime-types doesn't support 'text/srt'
   */
  format = format === 'text/srt' ? 'application/x-subrip' : format;
  const extension = mimeTypes.extension(format) || format;
  let label = getLabelValue(labelInput) || 'Untitled';
  let filename = label;
  if (Object.keys(labelInput).length > 1) {
    label = labelInput[Object.keys(labelInput)[0]][0];
    filename = labelInput['none'][0];
  }
  const { isMachineGen, _ } = identifyMachineGen(label);
  const file = {
    id: id,
    label: `${label} (.${extension})`,
    filename: filename,
    fileExt: extension,
    isMachineGen: isMachineGen,
  };
  return file;
};

/**
 * Retrieve the list of alternative representation files in manifest or canvas
 * level to make available to download
 * @function IIIFParser#getRenderingFiles
 * @param {Object} manifest
 * @returns {Object} List of files under `rendering` property in manifest and canvases
 */
export function getRenderingFiles(manifest) {
  let manifestFiles = [];
  let canvasFiles = [];
  let manifestRendering = manifest.rendering;

  const canvases = manifest.items;

  if (manifestRendering) {
    manifestRendering.map((r) => {
      const file = buildFileInfo(r.format, r.label, r.id);
      manifestFiles.push(file);
    });
  }

  if (canvases) {
    canvases.map((canvas, index) => {
      let canvasRendering = canvas.rendering;
      let files = [];
      if (canvasRendering) {
        canvasRendering.map((r) => {
          const file = buildFileInfo(r.format, r.label, r.id);
          files.push(file);
        });
      }
      // Use label of canvas or fallback to canvas id
      canvasFiles.push({
        label: getLabelValue(canvas.label) || `Section ${(index + 1)}`,
        files: files
      });
    });
  }
  return { manifest: manifestFiles, canvas: canvasFiles };
}

/**
 * Read metadata from both Manifest and Canvas levels as needed
 * @function IIIFParser#getMetadata
 * @param {Object} manifest
 * @param {Boolean} readCanvasMetadata read metadata from Canvas level
 * @return {Array} list of key value pairs for each metadata item in the manifest
 */
export function getMetadata(manifest, readCanvasMetadata) {
  let canvasMetadata = [];
  let allMetadata = { canvasMetadata: canvasMetadata, manifestMetadata: [], rights: [] };

  // Parse Canvas-level metadata blocks for each Canvas
  let canvases = manifest.items;
  if (readCanvasMetadata && canvases) {
    for (const i in canvases) {
      let canvasindex = parseInt(i);
      const rightsMetadata = parseRightsAndReqStatement(canvases[canvasindex], 'Canvas');
      canvasMetadata.push({
        canvasindex: canvasindex,
        metadata: parseMetadata(
          canvases[canvasindex].metadata, 'Canvas'
        ),
        rights: rightsMetadata
      });
    };
    allMetadata.canvasMetadata = canvasMetadata;
  }
  // Parse Manifest-level metadata block
  const manifestMetadata = manifest.metadata;
  const parsedManifestMetadata = parseMetadata(manifestMetadata, 'Manifest');
  allMetadata.manifestMetadata = parsedManifestMetadata;
  const rightsMetadata = parseRightsAndReqStatement(manifest, 'Manifest');
  allMetadata.rights = rightsMetadata;

  return allMetadata;
}

/**
 * Parse metadata in the Manifest/Canvas into an array of key value pairs
 * @function IIIFParser#parseMetadata
 * @param {Array} metadata list of metadata in Manifest
 * @param {String} resourceType resource type which the metadata belongs to
 * @returns {Array} an array with key value pairs for the metadata 
 */
export function parseMetadata(metadata, resourceType) {
  let parsedMetadata = [];
  if (metadata && metadata?.length > 0) {
    metadata.map(md => {
      // get value and replace \n characters with <br/> to display new lines in UI
      let value = getLabelValue(md.value, true)?.replace(/\n/g, "<br />");
      let purifiedValue = sanitizeHTML(value);
      parsedMetadata.push({
        label: getLabelValue(md.label),
        value: purifiedValue
      });
    });
    return parsedMetadata;
  } else {
    console.log('iiif-parser -> parseMetadata() -> no metadata in ', resourceType);
    return parsedMetadata;
  }
}

/**
 * Parse requiredStatement and rights information as metadata
 * @function IIIFParser#parseRightsAndReqStatement
 * @param {Object} resource Canvas or Manifest JSON-ld
 * @param {String} resourceType resource type (Manifest/Canvas) for metadata
 * @returns {Array<JSON Object>}
 */
function parseRightsAndReqStatement(resource, resourceType) {
  let otherMetadata = [];
  const requiredStatement = resource.requiredStatement;
  if (requiredStatement) {
    otherMetadata = parseMetadata([requiredStatement], resourceType);
  }
  const rights = resource.rights;
  if (rights) {
    const isURL = (/^(https?:\/\/[^\s]+)|(www\.[^\s]+)/).test(rights);
    otherMetadata.push({
      label: 'License',
      value: isURL ? `<a href=${rights}>${rights}</a>` : rights
    });
  }
  return otherMetadata;
}

/**
 * Parse manifest to see if auto-advance behavior present at manifest level
 * @function IIIFParser#parseAutoAdvance
 * @param {Array} behavior behavior array from Manifest
 * @return {Boolean}
 */
export function parseAutoAdvance(behavior) {
  return !behavior ? false : behavior?.includes("auto-advance");
}

/**
 * Parse 'structures' into an array of nested JSON objects with required information for
 * structured navigation UI rendering.
 * When a given Manifest has no Range items in 'structures' that are intended to be displayed
 * in structure navigation (without a 'no-nav' or 'thumbnail-nav' behavior), a default table of
 * contents with one section per Canvas in the Manifest's `items` list is built.
 * IMPORTANT: Ramp only displays Ranges with Canvas references to canvases in the current
 * Manifest in the current implementation.
 * @param {Object} manifest
 * @param {Array} canvasesInfo info relevant to each Canvas in the Manifest
 * @param {Boolean} isPlaylist
 * @param {String} activeSequenceId id of the selected 'sequence' Range
 * @returns {Object}
 *  obj.structures: a nested json object structure derived from
 *    'structures' property in the given Manifest
 *  obj.timespans: timespan items linking to Canvas
 *  obj.markRoot: display root Range in the UI
 *  obj.hasCollapsibleStructure: has timespans/children in at least one Canvas
 */
export function getStructureRanges(manifest, canvasesInfo, isPlaylist = false, activeSequenceId) {
  let timespans = [];
  let manifestDuration = 0;
  let hasRoot = false;
  let cIndex = 0;
  let hasCollapsibleStructure = false;
  // Initialize the subIndex for tracking indices for timespans in structure
  let subIndex = 0;

  // Get the referenced Canvas in a Range or its child Ranges
  const getRelatedCanvasId = (range) => range.getCanvasIds()[0]
    ?? range.getRanges().map(getRelatedCanvasId).find((id) => id != undefined);

  let parseItem = (range, rootNode) => {
    let behavior = range.getBehavior();
    if (!NO_DISPLAY_STRUCTURE_BEHAVIORS.includes(behavior)) {
      let label = getLabelValue(range.getLabel().getValue());
      let canvases = range.getCanvasIds();
      let metadata = parseMetadata(
        range.getMetadata().map(md => ({
          label: md.getLabel(),
          value: md.getValue(),
        })),
        'Range'
      );

      let duration = manifestDuration; let canvasDuration = manifestDuration;

      let isRoot = rootNode == range && cIndex == 0;
      let isCanvas;
      let isClickable = false; let isEmpty = false;
      let summary = undefined; let homepage = undefined;
      let id = undefined;

      if (hasRoot) {
        // When parsing the root Range in structures, treat it as a Canvas
        isCanvas = isRoot || (canvasesInfo.length > 1 && rootNode == range.parentRange);
        if (canvasesInfo.length > 1 && rootNode == range.parentRange) {
          // Sections in a 'sequence' Range is in a different order than canvasesInfo
          const relatedCanvasId = isSequenceRange(rootNode) ? getRelatedCanvasId(range) : undefined;
          const relatedCanvasIfo = relatedCanvasId
            && canvasesInfo.find((c) => c.canvasId === getCanvasId(relatedCanvasId));

          cIndex = relatedCanvasIfo ? relatedCanvasIfo.canvasIndex + 1 : cIndex + 1;
        } else if (canvasesInfo.length == 1) {
          // When only one Canvas is in the items list
          cIndex = 1;
        }
      } else {
        isCanvas = rootNode == range.parentRange && canvasesInfo[cIndex - 1] != undefined;
      }

      /* According to the IIIF Presentation 3.0 spec, if a Range includes parts (mediafragments)
      of Canvas references then, each part needs to be rendered as an entry in the navigation display.
      This function builds independent clickable items for each Canvas fragment in the Range. */
      const parseCanvasPart = (mediaFragmentId, itemIndex, itemIndexLabel) => {
        const canvasId = getCanvasId(mediaFragmentId);
        let fragmentCanvas = canvasesInfo?.length > 0
          ? canvasesInfo.filter((c) => c.canvasId === canvasId)[0]
          : null;
        if (fragmentCanvas == null) return null;

        const [uri, mediafragment] = mediaFragmentId.split('#');
        // Build mediafragment if it is not given in the Canvas id for the Range
        const partId = mediafragment ? mediaFragmentId : `${uri}#t=0,${fragmentCanvas.duration}`;
        const { start, end } = getMediaFragment(partId, fragmentCanvas.duration);

        return {
          label, summary, isRoot: false, homepage, canvasDuration: fragmentCanvas.duration,
          id: partId, times: { start, end }, isTitle: false, rangeId: range.id,
          isEmpty: fragmentCanvas.isEmpty, isCanvas: false, itemIndex, itemIndexLabel,
          canvasIndex: (fragmentCanvas?.canvasIndex ?? -1) + 1,
          items: [], duration: timeToHHmmss(end - start),
          isClickable: true, isMultiRange: true,
        };
      };

      /* When a Range has multiple items (Canvas parts), create one item per part to display
      in the navigation display independetly. Sibling Canvas parts under the same Range has
      the same item index suffixed by lower-case letters (e.g. 10a, 10b) */
      if (!isCanvas && canvases.length > 1) {
        const groupIndex = ++subIndex;
        const partItems = canvases
          .map((c, i) => {
            // Build suffixes for i > 26 by stacking characters
            let suffix = '';
            while (i >= 0) {
              suffix = String.fromCharCode(97 + (i % 26)) + suffix;
              i = Math.floor(i / 26) - 1;
            }
            return parseCanvasPart(c, groupIndex, `${groupIndex}${suffix}`);
          })
          .filter((s) => s != null);
        timespans.push(...partItems);
        return partItems;
      }

      // Set 'id' in the form of a mediafragment
      if (canvases.length > 0) {
        if (isCanvas) {
          const [uri, mediafragment] = canvases[0].split('#');
          if (mediafragment) {
            // Example: http://example.com/manifest/canvas#t=0,duration
            id = `${canvases[0].split(',')[0]},`;
          } else {
            // Build mediafragment when it is not given in the Canvas id for the Range
            // Example: http://example.com/manifest/canvas
            id = `${uri}#t=0,`;
          }
        } else {
          id = canvases[0];
        }
      }

      // Consider collapsible structure only for ranges non-equivalent to root-level items
      if (range.getRanges()?.length > 0 && !isRoot && isCanvas) hasCollapsibleStructure = true;
      // Get range start and end time from id using manifesto.js Range class method
      let rangeDuration = range.getDuration();
      if (rangeDuration != undefined && !isRoot) {
        let { start, end } = rangeDuration;
        duration = end - start;
        if (isNaN(duration) && id != undefined) {
          /* Fallback: parse range start and end time from media fragment in 'id'. 'getMediaFragment()'
          parses both '#t=511,527' and '#t=00:08:31,00:08:47' formats. */
          let { start, end } = id ? getMediaFragment(id, canvasDuration) : { start: 0, end: 0 };
          duration = end - start;
        }
        if (isCanvas) { canvasDuration = duration; }
      }
      let itemCanvasIndex = cIndex;
      if (canvases.length > 0 && canvasesInfo?.length > 0) {
        let canvasInfo = canvasesInfo
          .filter((c) => c.canvasId === getCanvasId(canvases[0]))[0];
        /* Use the referenced Canvas's index for timespans, since a timespan can be nested under a
        different Canvas's section in 'structures'. e.g. Range with multiple Canvas parts from
        different Canvases. */
        if (!isCanvas) itemCanvasIndex = canvasInfo.canvasIndex + 1;
        isEmpty = canvasInfo.isEmpty;
        summary = canvasInfo.summary;
        homepage = canvasInfo.homepage;
        if (canvasInfo.range != undefined) {
          const { start, end } = canvasInfo.range;
          // Use the full Canvas duration instead of clipped range for duration display
          canvasDuration = canvasInfo.duration;
          if (isCanvas) { duration = end - start; }
        }
      }

      /* Parse start and end times from mediafragment URI. Canvas-level item 'id' property only keeps the
      start time, so read the end time from the Canvas reference when it has a mediafragment.
      And Canvas-level items without a Canvas reference get  { start: 0, end: 0 } to avoid full
      time-rail highlighting. */
      const fragmentURI = isCanvas && canvases[0]?.includes('#t=') ? canvases[0] : id;
      const showHighlight = !isCanvas || isPlaylist;
      let times = fragmentURI && showHighlight ? getMediaFragment(fragmentURI, canvasDuration) : { start: 0, end: 0 };

      // A timespan is only clickable when its start/end falls within the Canvas' duration
      if (canvases.length > 0 && canvasesInfo?.length > 0) {
        isClickable = checkSrcRange(times, { end: canvasDuration });
      }

      // Increment index for children timespans within a Canvas
      if (!isCanvas && canvases.length > 0) subIndex++;

      let item = {
        label, summary, isRoot, homepage, canvasDuration, id, times, metadata,
        isTitle: canvases.length === 0 ? true : false,
        rangeId: range.id,
        isEmpty: isEmpty,
        isCanvas: isCanvas,
        itemIndex: isCanvas ? cIndex : subIndex,
        canvasIndex: itemCanvasIndex,
        items: range.getRanges()?.length > 0 ? range.getRanges().flatMap(r => parseItem(r, rootNode)) : [],
        duration: timeToHHmmss(duration),
        isClickable: isClickable,
      };
      // Collect timespans in a separate array
      if (canvases.length > 0) {
        timespans.push(item);
      }
      return item;
    };
  };

  try {
    // Wrap Canvas refs in 'sequence' Ranges to make them parser-friendly
    if (activeSequenceId !== undefined && canvasesInfo?.length > 1) {
      manifest = wrapSequenceCanvases(manifest, activeSequenceId, canvasesInfo);
    }

    const topRanges = parseManifest(manifest).getTopRanges();
    let validRanges = [];
    if (topRanges?.length > 0) {
      validRanges = topRanges[0].items.filter(r => {
        const behavior = r.getBehavior();
        if (behavior == null || !NO_DISPLAY_STRUCTURE_BEHAVIORS.includes(behavior)) {
          return r;
        }
      }).filter(id => id != undefined);
    }

    // const rootNode = validRanges?.length > 0 ? validRanges[0] : null;
    // const rootBehavior = rootNode ? rootNode.getBehavior() : '';

    if (validRanges?.length === 0) {
      const structures = getTableOfContents(canvasesInfo, isPlaylist);
      return { structures, timespans: [...structures], markRoot: false, hasCollapsibleStructure };
    } else {
      /* When the a 'sequence' Range is active, use its content to create the navigational content
      in the StructuredNavigation component. For the synthetic sequence with id 'manifest-order' in
      Ramp, select the top-level Range without behavior='sequence' in 'structures'. */
      const sequenceRange = validRanges.find((r) => r.id === activeSequenceId && isSequenceRange(r));
      const activeSequenceRange = activeSequenceId === 'manifest-order'
        ? validRanges.find((r) => !isSequenceRange(r)) : sequenceRange;
      const rootNode = activeSequenceId === undefined ? validRanges[0] : activeSequenceRange;
      if (!rootNode) {
        return { structures: [], timespans: [], markRoot: false, hasCollapsibleStructure };
      }
      let structures = [];
      const rootBehavior = rootNode ? rootNode.getBehavior() : '';
      if (isPlaylist || rootBehavior === 'top') {
        let canvasRanges = rootNode.getRanges();
        if (canvasRanges?.length > 0) {
          canvasRanges.map((range, index) => {
            const behavior = range.getBehavior();
            if (!NO_DISPLAY_STRUCTURE_BEHAVIORS.includes(behavior)) {
              // Reset the index for timespans in structure for each Canvas
              subIndex = 0;
              cIndex = index + 1;
              structures.push(parseItem(range, rootNode));
            }
          });
        }
      } else {
        hasRoot = true;
        // Total duration for all resources in the Manifest
        manifestDuration = canvasesInfo.reduce(
          (duration, canvas) => duration + canvas.range.end, 0
        );
        structures.push(parseItem(rootNode, rootNode, cIndex));
        // Adjust the itemIndexLabel to reflect incremental order instead of the respective Canvas index
        if (isSequenceRange(rootNode)) {
          structures[0].items.filter((s) => s.isCanvas)
            .forEach((s, index) => { s.itemIndexLabel = `${index + 1}`; });
        }
      }
    }

    // Mark root Range for a single-canvased Manifest
    const markRoot = hasRoot && canvasesInfo?.length > 1;
    return { structures, timespans, markRoot, hasCollapsibleStructure };
  } catch (e) {
    console.error('iiif-parser -> getStructureRanges() -> error parsing structures', e);
    throw new Error(GENERIC_ERROR_MESSAGE);
  }
}

/**
 * Read 'services' block in the Manifest or in relevant Canvas. Services listed
 * at the manifest-level takes precedence.
 * Returns the id of the service typed 'SearchService2' to enable content 
 * search 
 * @function IIIFParser#getSearchService
 * @param {Object} resource a Manifest/Canvas to read searchService endpoint
 * @returns 
 */
export function getSearchService(resource) {
  let searchService = null;
  if (resource) {
    const services = resource.service;
    if (services && services.length > 0) {
      const searchServices = services.filter(
        s => s.type === 'SearchService2'
      );
      searchService = searchServices?.length > 0
        ? searchServices[0].id
        : null;
    }
  }
  return searchService;
}

/**
 * Read 'services' block from a Canvas' Annotation body for IIIF Auth flow 2.0.
 * When the Annotation body has a 'Choice', parse the service information in the first
 * item in body's 'items' list, with the assumption that service information across
 * choices are identical.
 * @function IIIFParser#getAuthService
 * @param {Object} canvas current Canvas to read auth service endpoints
 * @returns {Object} { version: Number, probe: Object, accessService: Object,
 * tokenService: Object, logoutService: Object, restricted: Boolean }
 */
export function getAuthService(canvas) {
  /* Check if a given access service has an 'id' and the required service 'type' */
  const validAccessService = (service, serviceType) => {
    return service?.id != undefined && service?.type === serviceType;
  };

  try {
    const body = canvas?.items?.[0]?.items?.[0]?.body;
    /* For Canvas 'body' with choice, parse auth service from within the an item
    in the list of choices. Assumption: auth service info is identical across all listed
    source choices within the Canvas. */
    const source = body?.type === 'Choice' ? body?.items?.[0] : body;
    const authService = source?.service;

    if (!authService) return null;

    const serviceArray = Array.isArray(authService) ? authService : [authService];
    const services = serviceArray.flatMap(s => Array.isArray(s) ? s : [s]);

    // Find and parse service type="AuthProbeService2"
    const probe = services.find(s => validAccessService(s, 'AuthProbeService2'));
    if (probe) {
      // Read probe services as an array
      const probeServicesRaw = probe.service ?? [];
      const probeServices = Array.isArray(probeServicesRaw) ? probeServicesRaw : [probeServicesRaw];
      const accessService = probeServices.find(
        s => validAccessService(s, 'AuthAccessService2') && ['active', 'kiosk'].includes(s.profile)
      ) ?? null;

      probe.errorHeading = getLabelValue(probe?.errorHeading) || 'Something went wrong';
      probe.errorNote = getLabelValue(probe?.errorNote) || 'Could not confirm authorization with token.';

      if (accessService) {
        accessService.confirmLabel = getLabelValue(accessService?.confirmLabel) || 'Log in';
        accessService.label = getLabelValue(accessService?.label) || 'Login';
        accessService.heading = getLabelValue(accessService?.heading) ?? null;
        accessService.note = getLabelValue(accessService?.note) ?? null;
      }

      // Parse access, token, and logout services if they exist
      const accessServices = Array.isArray(accessService?.service)
        ? accessService.service
        : accessService?.service ? [accessService.service] : [];
      const tokenService = accessServices.find(s => s.type === 'AuthAccessTokenService2') ?? null;
      if (tokenService) {
        tokenService.errorHeading = getLabelValue(tokenService?.errorHeading) || 'Authentication failed';
        tokenService.errorNote = getLabelValue(tokenService?.errorNote) || 'Could not obtain an access token.';
      }

      const logoutService = accessServices.find(s => validAccessService(s, 'AuthLogoutService2')) ?? null;
      // Do not set default value, because the logout menu UI is changed based on its existence
      if (logoutService) {
        logoutService.label = getLabelValue(logoutService?.label);
      }
      const restricted = !accessService || !tokenService;

      return { version: 2, probe, accessService, tokenService, logoutService, restricted };
    }
  } catch {
    return null;
  }
}

/**
 * Read and parse a 'seeAlso' waveform dataset off of a given IIIF resource.
 * The given IIIF resource can be either a Canvas or a 'painting' Annotation
 * in a Canvas.
 * This function treats a value as a waveform if it has only machine-readable
 * datasets. Images are disregarded.
 * @function IIIFParser#getSeeAlsoWaveform
 * @param {Object} resource Canvas or Annotation carrying a 'seeAlso' property
 * @returns {Object}
 */
function getSeeAlsoWaveform(resource) {
  const waveformDatasets = [].concat(resource?.seeAlso ?? [])
    .map((r) => ({
      resource: r,
      ...getWaveformType(r?.format, r?.id),
    }))
    .filter(({ waveformType }) => waveformType !== null);

  const waveformData = waveformDatasets.find(({ waveformType }) => waveformType === 'data');
  if (waveformData) {
    return {
      id: waveformData.resource.id, format: waveformData.format,
      waveformType: 'data', source: 'seeAlso',
    };
  }
  return null;
}

/**
 * Read and parse waveform resource(s) in a Canvas. Since waveform can be presented
 * as both a dataset or an image it can be represented in the Canvas via both
 * 'seeAlso' and 'accompanyingCanvas' properties.
 * 1. 'seeAlso' - e.g. Avalon's JSON dataset, British Library's binary dataset
 * 2. 'accompanyingCanvas'/'accompanyingContainer' - e.g. Internet Archive's pre-rendered waveform PNG
 * Waveform resource is parsed in the following priority order;
 * - read 'seeAlso' values at each Annotation in the given Canvas (most granular) if available
 * - read 'seeAlso' values from Canvas if available (binary datasets)
 * - fallback to check 'accompanyingCanvas'/'accompanyingContainer' property (images) in Canvas
 * With this approach, if both datasets and images are available as a waveform; datasets
 * are given priority, because it facilitate a pixel rendering of data.
 * @function IIIFParser#getWaveformResource
 * @param {Object} canvas current Canvas to look for waveform data in
 * @param {Number} version Presentation API version of the Manifest
 * @returns {Array}
 */
export function getWaveformResource(canvas, version = '3') {
  // Read 'seeAlso' values at each Annotation in the Canvas
  if (canvas?.items?.[0]?.items?.length > 1) {
    const paintingAnnotations = getAnnotations(canvas, '', version)
      .filter((a) => hasMotivation(a?.motivation, 'painting'));
    if (paintingAnnotations.length > 1) {
      return paintingAnnotations
        .map((annotation) => getSeeAlsoWaveform(annotation))
        .filter((waveform) => waveform !== null);
    }
  }

  // Read 'seeAlso' values in the Canvas
  const waveformData = getSeeAlsoWaveform(canvas);
  if (waveformData) return [waveformData];

  /* Fallback to accompanyingCanvas/accompanyingContainer resource. Only treat this as a
  waveform image when its label says so because, the 'accompanyingCanvas' can carry
  non-waveform specific image resources. */
  const waveformImage = getAccompanyingResource(canvas, version);
  const labledAsWaveform = getLabelValue(waveformImage?.label).toLowerCase().includes('waveform');
  if (waveformImage?.type === 'Image' && waveformImage?.id && labledAsWaveform) {
    return [{
      id: waveformImage.id, format: waveformImage.format,
      waveformType: 'image', source: 'accompanyingCanvas'
    }];
  }

  return [];
}

/**
 * Get accompanyingCanvas(3.0)/accompanyingContainer(4.0) value for images
 * @function IIIFParser#getAccompanyingResource
 * @param {Object} annotation IIIF Annotation object
 * @param {String} version Presentation API version of the Manifest
 * @return {String}
 */
export function getAccompanyingResource(annotation, version = '3') {
  try {
    let accompanyingResource = annotation[getAccompanyingProp(version)];
    if (accompanyingResource && accompanyingResource != undefined) {
      let items = accompanyingResource.items[0].items;
      if (items?.length > 0 && items[0].body != undefined
        && hasMotivation(items[0].motivation, 'painting')) {
        const body = items[0].body;
        const { waveformType, format } = getWaveformType(body?.format, body.id);
        return {
          id: body.id, format, type: body?.type ?? null, waveformType,
          label: accompanyingResource.label
        };
      }
    } else {
      return null;
    }
  } catch (error) {
    throw error;
  }
}

/**
 * Build Canvas-level navigation items from the Canvases in a Manifest, used as a default
 * table of contents when the Manifest has no valid structure Ranges.
 * Each structure item is built identically to a Canvas-level items built by parseItem() in
 * getStructureRanges(), so that they are handled the same way as sections in StructuredNavigation
 * component.
 * @function IIIFParser#getTableOfContents
 * @param {Array} canvasesInfo info relevant to each Canvas in the Manifest
 * @param {Boolean} isPlaylist
 * @returns {Array}
 */
function getTableOfContents(canvasesInfo, isPlaylist = false) {
  if (canvasesInfo?.length == 0) return [];

  let content = [];

  // Build table of contents from information extracted from 'items' in the Manifest
  canvasesInfo.forEach(canvas => {
    const { canvasURL, canvasIndex, duration, isEmpty, homepage, label, range, summary } = canvas;

    // Read the full Canvas duration from Canvas info
    const canvasDuration = Number(duration);
    // If the Canvas is a clip of the full media file read its time range
    const clippedDuration = range != undefined ? range.end - range.start : canvasDuration;
    /* In playlist Manifests, use the Canvas range for the playlist item 'times' if it is a clip of media
    resource, otherwise set times { start: 0, end: 0 } to avoid full time-rail highlighting for both
    playlist and regular Manifests. */
    const times = isPlaylist && range != undefined ? { ...range } : { start: 0, end: 0 };
    // Build 'id' identical to Canvas-level 'id' in parseItem()
    const id = `${canvasURL}#t=${times.start},`;
    const item = {
      label, summary, isRoot: false, homepage, canvasDuration, id, times, metadata: [], isTitle: false,
      rangeId: canvasURL, isEmpty, isCanvas: true, itemIndex: canvasIndex + 1, canvasIndex: canvasIndex + 1, items: [],
      duration: timeToHHmmss(clippedDuration), isClickable: checkSrcRange(times, { end: duration })
    };
    content.push(item);
  });

  return content;
}

/**
 * Parse Ranges with behavior='sequence' in 'structures'. These sequences
 * are used in the MediaPlayer to determine the order of playback when
 * switching between Canvases using previous/next buttons and auto-advancing
 * from a Canvas to the next when auto-advance is turned ON.
 *  * @function IIIFParser#getSequences
 * @param {Object} manifest given IIIF Manifest
 * @param {Array} canvasesInfo info relevant to each Canvas in the Manifest
 * @returns {Array}
 */
export function getSequences(manifest, canvasesInfo) {
  try {
    const topRanges = parseManifest(manifest).getTopRanges();
    let sequenceRanges = [];
    if (topRanges?.length > 0) {
      sequenceRanges = topRanges[0].items.filter(r => {
        const behavior = r.getBehavior();
        if (isSequenceRange(r)) {
          return r;
        }
      }).filter(id => id != undefined);
    }
    if (sequenceRanges?.length === 0 || canvasesInfo?.length === 0) {
      return [];
    }

    const sequences = [];
    sequenceRanges.forEach((range) => {
      const canvasOrder = [];
      let label = getLabelValue(range.getLabel().getValue()) || `Sequence ${sequences.length + 1}`;
      const sequenceCanvases = range.getCanvasIds();
      sequenceCanvases.forEach((canvasId) => {
        const canvasIndex = canvasesInfo.findIndex((c) => c.canvasId === getCanvasId(canvasId));
        if (canvasIndex < 0) {
          console.warn('iiif-parser -> getSequences() -> Canvas not found in Manifest, ', canvasId);
        } else {
          canvasOrder.push(canvasIndex);
        }
      });

      if (canvasOrder?.length > 0) {
        sequences.push({
          id: range.id, label, canvasOrder, isManifestOrder: false
        });
      }
    });

    if (sequences?.length === 0) return [];
    // Add a made-up Manifest order to the list for displaying the non-sequence Range navigation
    return [
      ...sequences,
      {
        id: 'manifest-order', label: 'Manifest Order',
        canvasOrder: canvasesInfo.map((_, index) => index),
        isManifestOrder: true,
      }
    ];
  } catch (error) {
    console.error('iiif-parser -> getSequences() -> error parsing sequences, ', error);
    return [];
  }
}
