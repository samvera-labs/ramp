import React, { createRef, useEffect, useMemo, useRef } from 'react';
import PropTypes from 'prop-types';
import cx from 'classnames';
import CollapseExpandButton from './NavUtils/CollapseExpandButton';
import StructureOnlyToggle from './StructurePlayback/StructureOnlyToggle';
import TreeNode from './NavUtils/TreeNode';
import { usePlayerDispatch, usePlayerState } from '../../context/player-context';
import { useManifestState, useManifestDispatch } from '../../context/manifest-context';
import { getCanvasId, getStructureRanges } from '@Services/iiif-parser';
import { getCanvasTarget, getMediaFragment } from '@Services/utility-helpers';
import { useErrorBoundary } from "react-error-boundary";
import { ReorderIcon } from '@Services/svg-icons';
import './StructuredNavigation.scss';

/**
 * Parse structures property in the Manifest, and build UI as needed.
 * For playlists: structures is displayed as a list of items.
 * For all the other manifests: each Canvas Range is highlighted as a section in the
 * display and their child elements are displayed in collapsible UI elements
 * respectively.
 * @param {Object} props
 * @param {String} props.showAllSectionsButton
 * @param {Object | Boolean} props.structurePlayback
 */
const StructuredNavigation = ({
  showAllSectionsButton = false, sectionsHeading = 'Sections',
  structurePlayback = false,
}) => {
  // Determine whether the 'structurePlayback' prop is an Object
  const isStructurePlaybackObject = typeof structurePlayback === 'object' && structurePlayback != null;

  // Read the initial structure-playback toggle status from props
  const toggleOn = isStructurePlaybackObject ? structurePlayback.toggleOn : structurePlayback;

  // Normalize structurePlayback prop to support both prop data types
  structurePlayback = {
    show: isStructurePlaybackObject, initStatus: toggleOn,
    label: (isStructurePlaybackObject && structurePlayback.label) || 'Play structure only'
  };

  const manifestDispatch = useManifestDispatch();
  const playerDispatch = usePlayerDispatch();

  const { clickedUrl, isClicked, isPlaying, player } = usePlayerState();
  const {
    allCanvases,
    canvasDuration,
    canvasIndex,
    hasMultiItems,
    targets,
    manifest,
    playlist,
    canvasIsEmpty,
    canvasSegments,
    sequences
  } = useManifestState();

  const { showBoundary } = useErrorBoundary();

  let canvasStructRef = useRef();
  let structureItemsRef = useRef();
  let canvasIsEmptyRef = useRef(canvasIsEmpty);
  let hasRootRangeRef = useRef(false);

  const structureContainerRef = useRef();
  const scrollableStructure = useRef();
  let hasCollapsibleStructRef = useRef(false);

  // Store focused item when changed from TreeNode component
  const focusedItemRef = useRef(null);
  const setFocusedItem = (el) => { focusedItemRef.current = el; };
  // Store focused item index in the structure
  const focusedItemIndexRef = useRef(-1);
  const setFocusedItemIndex = (i) => { focusedItemIndexRef.current = i; };

  const structureContentRef = useRef(null);

  const activeSequence = sequences?.items?.[sequences?.activeIndex];
  const activeSequenceId = activeSequence?.id;

  // Memoise the parsed top-level Range for selected sequence for each Manifest
  const parsedStructuresRef = useRef({ manifest: null, sequences: new Map() });

  useEffect(() => {
    if (manifest && parsedStructuresRef.current.manifest != manifest) {
      parsedStructuresRef.current = { manifest, sequences: new Map() };
    }
  }, [manifest]);

  useEffect(() => {
    if (manifest) {
      try {
        const { sequences } = parsedStructuresRef.current;
        // Parse Range only when the sequence has not been saved before
        if (!sequences.has(activeSequenceId)) {
          const structureInfo = getStructureRanges(manifest, allCanvases, playlist.isPlaylist, activeSequenceId);
          sequences.set(activeSequenceId, structureInfo);
        }

        let { structures, timespans, markRoot, hasCollapsibleStructure } = sequences.get(activeSequenceId);
        structureItemsRef.current = structures;
        canvasStructRef.current = structures;
        hasRootRangeRef.current = markRoot;
        hasCollapsibleStructRef.current
          = hasCollapsibleStructure && showAllSectionsButton && !playlist.isPlaylist;
        // Remove root-level structure item from navigation calculations
        if (structures?.length > 0 && structures[0].isRoot) {
          canvasStructRef.current = structures[0].items;
        }
        manifestDispatch({ structures: canvasStructRef.current, type: 'setStructures' });
        manifestDispatch({ timespans, type: 'setCanvasSegments' });
        structureContainerRef.current.isScrolling = false;
      } catch (error) {
        showBoundary(error);
      }
    }
  }, [activeSequenceId, playlist.isPlaylist]);

  // Set currentNavItem when current Canvas is an inaccessible/empty item
  useEffect(() => {
    if (canvasIsEmpty && playlist.isPlaylist) {
      manifestDispatch({
        item: canvasSegments[canvasIndex],
        type: 'switchItem'
      });
    }
  }, [canvasIsEmpty, canvasIndex]);

  useEffect(() => {
    if (isClicked) {
      const clickedItem = canvasSegments.filter(c => c.id === clickedUrl);
      if (clickedItem?.length > 0) {
        // Only update the current nav item for timespans
        // Eliminate Canvas level items unless the structure is empty
        const { isCanvas, items } = clickedItem[0];
        if (!isCanvas || (items.length == 0 && isCanvas)) {
          manifestDispatch({ item: clickedItem[0], type: 'switchItem' });
        }
      }
      const currentCanvasIndex = allCanvases.findIndex(
        (c) => c.canvasURL === getCanvasId(clickedUrl)
      );
      const timeFragment = getMediaFragment(clickedUrl, canvasDuration);

      // Invalid time fragment
      if (!timeFragment || timeFragment == undefined) {
        console.error(
          'StructuredNavigation -> invalid media fragment in structure item -> ', timeFragment
        );
        return;
      }
      let timeFragmentStart = timeFragment.start;

      if (hasMultiItems) {
        const { srcIndex, fragmentStart } = getCanvasTarget(
          targets,
          timeFragment,
          canvasDuration
        );

        timeFragmentStart = fragmentStart;
        manifestDispatch({ srcIndex, type: 'setSrcIndex' });
      } else {
        // When clicked structure item is not in the current canvas
        if (canvasIndex != currentCanvasIndex && currentCanvasIndex > -1) {
          manifestDispatch({
            canvasIndex: currentCanvasIndex,
            type: 'switchCanvas',
          });
          canvasIsEmptyRef.current = allCanvases[currentCanvasIndex]?.isEmpty;
        }
      }

      if (player && !canvasIsEmptyRef.current) {
        player.currentTime(timeFragmentStart);
        playerDispatch({
          startTime: timeFragment.start,
          endTime: timeFragment.end,
          type: 'setTimeFragment',
        });

        // Use this value in iOS to set the initial progress
        // in the custom progress bar
        player.structStart = timeFragmentStart;
        playerDispatch({
          currentTime: timeFragmentStart,
          type: 'setCurrentTime',
        });
        // Setting userActive to true shows timerail breifly, helps
        // to visualize the structure in player while playing
        if (isPlaying) player.userActive(true);
      } else if (canvasIsEmptyRef.current) {
        // Reset isClicked in state for
        // inaccessible items (empty canvases)
        playerDispatch({
          type: 'resetClick',
        });
      }
    }
  }, [isClicked, player]);

  // Structured nav is populated by the time the player hook fires so we listen for
  // that to run the check on whether the structured nav is scrollable.
  useEffect(() => {
    if (structureContainerRef.current) {
      const elem = structureContainerRef.current;
      const structureBorder = structureContainerRef.current.parentElement;
      const structureEnd = Math.abs(elem.scrollHeight - (elem.scrollTop + elem.clientHeight)) <= 1;
      scrollableStructure.current = !structureEnd;
      if (structureBorder) { resizeObserver.observe(structureBorder); }
    }
  }, [player]);

  // Update scrolling indicators when end of scrolling has been reached
  const handleScrollable = (e) => {
    let elem = e.target;
    if (elem.classList.contains('ramp--structured-nav__border')) { elem = elem.firstChild; }
    const scrollMsg = elem.nextSibling;
    const structureEnd = Math.abs(elem.scrollHeight - (elem.scrollTop + elem.clientHeight)) <= 1;

    if (elem && structureEnd && elem.classList.contains('scrollable')) {
      elem.classList.remove('scrollable');
    } else if (elem && !structureEnd && !elem.classList.contains('scrollable')) {
      elem.classList.add('scrollable');
    }

    if (scrollMsg && structureEnd && scrollMsg.classList.contains('scrollable')) {
      scrollMsg.classList.remove('scrollable');
    } else if (scrollMsg && !structureEnd && !scrollMsg.classList.contains('scrollable')) {
      scrollMsg.classList.add('scrollable');
    }
  };

  // Update scrolling indicators when structured nav is resized
  const resizeObserver = new ResizeObserver(entries => {
    for (let entry of entries) {
      handleScrollable(entry);
    }
  });

  /**
   * Update isScrolling flag within structure container ref, which is
   * used by TreeNode component to decide to/not to auto scroll the content
   * @param {Boolean} state 
   */
  const handleMouseOver = (state) => {
    structureContainerRef.current.isScrolling = state;
  };

  const handleKeyDown = (e) => {
    // Get all timespan (both links/plain text) structure items in the component
    const structureItems = structureContainerRef.current.querySelectorAll(
      'button.ramp--structured-nav__section-title, a.ramp--structured-nav__item-link, \
      span.ramp--structured-nav__item-link.not-clickable'
    );
    if (structureItems?.length > 0) {
      // Re-calculate the nextIndex when focused item is changed from within TreeNode
      if (focusedItemRef.current) {
        const focusedIndex = Array.prototype.indexOf.call(structureItems, focusedItemRef.current);
        setFocusedItemIndex(focusedIndex);
        //  Reset focused item
        setFocusedItem(null);
      }
      let nextIndex = focusedItemIndexRef.current;
      /**
       * Default behavior is prevented (e.preventDefault()) only for the handled 
       * key combinations to allow other keyboard shortcuts to work as expected.
       */
      if (e.key === 'ArrowDown') {
        // Wraps focus back to first cue when the end of transcript is reached
        nextIndex = (focusedItemIndexRef.current + 1) % structureItems.length;
        e.preventDefault();
      } else if (e.key === 'ArrowUp') {
        // When nothing has been focused yet, pressing 'up' arrow moves focus to the last struct item
        nextIndex = focusedItemIndexRef.current < 0
          ? structureItems.length - 1
          : (focusedItemIndexRef.current - 1 + structureItems.length) % structureItems.length;
        e.preventDefault();
      } else if (e.key === 'Tab') {
        if (e.shiftKey) {
          if (structureContainerRef.current.parentElement.parentElement && nextIndex < 0) {
            /**
             * Return focus to the container at root level on (Shift + Tab) key combination 
             * press without navigating through the structure items first
             */
            structureContainerRef.current.parentElement.parentElement.focus();
          } else {
            /**
             * Return focus to parent container on (Shift + Tab) key combination press after
             * the user has navigated through the structure items
             */
            e.preventDefault();
            structureContainerRef.current.parentElement.focus();
          }
          return;
        }
      }

      // Update focus to the next/previous structure item in the list
      if (nextIndex > -1 && nextIndex < structureItems.length) {
        structureItems[focusedItemIndexRef.current] ? structureItems[focusedItemIndexRef.current].tabIndex = -1 : null;
        structureItems[nextIndex].tabIndex = 0;
        structureItems[nextIndex].focus();
        setFocusedItemIndex(nextIndex);
      }
    }
  };

  const numberOfSections = useMemo(() => {
    return structureItemsRef.current?.length || 0;
  }, [structureItemsRef.current]);

  const showStructureToggle = useMemo(() => {
    // There are no timespans to highlight when only section items are in structure (e.g. ToC)
    const hasTimespans = canvasSegments?.some((s) => !s.isCanvas);
    return hasTimespans && !playlist.isPlaylist;
  }, [canvasSegments, playlist.isPlaylist]);

  const isSequenceTree = activeSequenceId != undefined
    && structureItemsRef.current?.[0]?.rangeId === activeSequenceId;

  if (!manifest) {
    return (<p className='ramp--no-structure'>
      No manifest - Please provide a valid manifest.
    </p>);
  }
  return (
    <div
      className={cx(
        'ramp--structured-nav',
        showAllSectionsButton && !playlist.isPlaylist ? ' display' : ''
      )}
      role='complementary'
      aria-label='structured navigation'
    >
      {activeSequence && (
        <div className='ramp--structured-nav__order' aria-live='polite' data-testid='structured-nav-order'>
          <span aria-hidden='true'><ReorderIcon /></span>
          <span>Playing in the order of </span>
          <span className='ramp--structured-nav__order-label'>{activeSequence.label}</span>
        </div>
      )}
      {showAllSectionsButton && !playlist.isPlaylist &&
        <div className={cx(
          'ramp--structured-nav__sections',
          // Hide sections panel for structures with root and doesn't have collapsible structure
          (!hasCollapsibleStructRef.current && hasRootRangeRef.current) && 'hidden'
        )}
          data-testid='structured-nav-sections'>
          <span
            data-testid='sections-heading-text'
            className={cx(
              'ramp--structured-nav__sections-text',
              hasRootRangeRef.current && 'hidden' // hide 'Sections' text when a root Range exists
            )}>{numberOfSections > 1 ? `${numberOfSections} ${sectionsHeading}` : sectionsHeading}</span>
          {hasCollapsibleStructRef.current && <CollapseExpandButton numberOfSections={numberOfSections} />}
        </div>
      }
      {showStructureToggle && <StructureOnlyToggle {...structurePlayback} />}
      <div className={cx(
        'ramp--structured-nav__border',
        numberOfSections == 0 && 'full-border'
      )} tabIndex={-1}>
        <div
          data-testid='structured-nav'
          className={cx(
            'ramp--structured-nav__content',
            scrollableStructure.current && 'scrollable',
            playlist?.isPlaylist && 'playlist-items',
            hasRootRangeRef.current && 'ramp--structured-nav__content-with_root'
          )}
          ref={structureContainerRef}
          onScroll={handleScrollable}
          onMouseLeave={() => handleMouseOver(false)}
          onMouseOver={() => handleMouseOver(true)}
          tabIndex={0}
          onKeyDown={handleKeyDown}
        >
          {numberOfSections > 0 ? (
            <ul
              // Re-render the structure when the active sequence changes
              key={isSequenceTree ? activeSequenceId : 'structure-tree'}
              className='ramp--structured-nav__tree'
              role='tree'
              data-testid='nested-tree'
              aria-label='nested structure tree content'
              ref={structureContentRef}
            >
              {structureItemsRef.current.map((item, index) => {
                return (
                  <TreeNode
                    {...item}
                    key={index}
                    sectionCount={numberOfSections}
                    sectionRef={createRef()}
                    structureContainerRef={structureContainerRef}
                    setFocusedItem={setFocusedItem}
                  />
                );
              })}
            </ul>
          ) : (
            <p className='ramp--no-structure'>
              There are no structures in the Manifest
            </p>
          )}
          <div aria-live='assertive' className='ramp--structured-nav__sr-only' />
        </div>
        <span className={cx(
          scrollableStructure.current && 'scrollable')}>
          Scroll to see more
        </span>
      </div>
    </div>
  );
};

StructuredNavigation.propTypes = {
  /** Show/hide a collapse/expand all sections button with a text heading (given as the value for the `sectionHeading` prop) above the structures.
   * This is only visible when the Manifest has collapsible structures even when this prop is turned on (**added in `@samvera/ramp@3.3.0`**). */
  showAllSectionsButton: PropTypes.bool,
  /** Label shown next to the collapse/expand all sections button  (**added in `@samvera/ramp@3.3.0`**). */
  sectionsHeading: PropTypes.string,
  /** Enable/disable structure driven playback feature. This prop accepts either,
   * - a Boolean shorthand - `<StructuredNavigation structurePlayback />` - which turns ON the feature in the background (without UI)
   * - an Object to customize the initial toggle status and label - `<StructuredNavigation structurePlayback={{ toggleOn: true,
   * label: 'Play structure only' }} />` - (** Next `@samvera/ramp` release **). */
  structurePlayback: PropTypes.oneOfType([PropTypes.bool, PropTypes.object]),
};

export default StructuredNavigation;
