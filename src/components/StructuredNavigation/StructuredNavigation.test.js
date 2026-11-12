import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import StructuredNavigation from './StructuredNavigation';
import manifestWoCanvasRefs from '@TestData/transcript-annotation';
import manifest from '@TestData/lunchroom-manners';
import singleCanvasManifest, { nonZeroFirstTimespan } from '@TestData/single-canvas';
import invalidStructure from '@TestData/invalid-structure';
import thumbnailNavStructure from '@TestData/transcript-multiple-canvas';
import playlist from '@TestData/playlist';
import emptyPlaylist from '@TestData/empty-playlist';
import emptyManifest from '@TestData/empty-manifest';
import nonCollapsibleStructure from '@TestData/multiple-canvas-auto-advance';
import outOfRangeManifest from '@TestData/out-of-range-structure';
import crossRangeManifest from '@TestData/multi-part-ranges';
import manifestWoStructure from '@TestData/ad-annotation';
import sequenceRangeManifest, { audioSequenceRange } from '@TestData/sequence-range';
import {
  withManifestProvider,
  withManifestAndPlayerProvider,
  withPlayerProvider,
  manifestState,
} from '../../services/testing-helpers';
import { ErrorBoundary } from 'react-error-boundary';
import * as hooks from '@Services/ramp-hooks';
import cloneDeep from 'lodash/cloneDeep';

describe('StructuredNavigation component', () => {
  // Jest does not support the ResizeObserver API so mock it here to allow tests to run.
  const ResizeObserver = jest.fn().mockImplementation(() => ({
    disconnect: jest.fn(),
    observe: jest.fn(),
    unobserve: jest.fn(),
  }));

  window.ResizeObserver = ResizeObserver;

  let originalLogger, originalError;
  beforeEach(() => {
    // Mock console functions
    originalLogger = console.log;
    originalError = console.error;
    console.log = jest.fn();
    console.error = jest.fn();
  });

  // Cleanup all Jest mocks after tests are run
  afterAll(() => {
    // Cleanup mocks
    jest.resetAllMocks();
    console.log = originalLogger;
    console.error = originalError;
  });

  describe('with manifest', () => {
    describe('with structures including Canvas references for sections', () => {
      beforeEach(() => {
        const NavWithPlayer = withPlayerProvider(StructuredNavigation, {
          initialState: {},
        });
        const NavWithManifest = withManifestProvider(NavWithPlayer, {
          initialState: { ...manifestState(manifest) },
        });
        render(
          <ErrorBoundary>
            <NavWithManifest />
          </ErrorBoundary>
        );
      });

      test('renders successfully', () => {
        expect(screen.queryByTestId('structured-nav'));
        expect(screen.getByTestId('structured-nav')).toHaveClass(
          'ramp--structured-nav__content ramp--structured-nav__content-with_root'
        );
        expect(screen.getAllByTestId('treeitem-section')).toHaveLength(3);
      });

      test('renders root Range as a non-collapsible span', () => {
        expect(screen.queryByText('Table of Contents')).not.toBeNull();

        const rootRange = screen.getAllByTestId('treeitem-section')[0];
        expect(rootRange).toHaveClass('ramp--structured-nav__section');
        // Only have the non-clickable span (no collapse arrow icon)
        expect(rootRange.children).toHaveLength(1);
        expect(rootRange.children[0]).toHaveClass('ramp--structured-nav__section-title not-clickable');
        expect(rootRange.children[0])
          .toHaveAttribute('data-testid', 'treeitem-section-span');

        // Conten within the non-clickable span
        expect(rootRange.children[0].children).toHaveLength(1);
        const sectionHead = rootRange.children[0];
        expect(sectionHead.children[0]).toHaveTextContent('Table of Contents');
        expect(sectionHead.children[0]).toHaveClass('ramp--structured-nav__title');
      });

      test('returns a List of items when structures are present in the manifest', () => {
        expect(screen.getAllByTestId('tree-item').length).toBeGreaterThan(0);
      });

      test('first Canvas item is a section title as a button', () => {
        expect(screen.queryByText('Table of Contents')).toBeInTheDocument();

        const firstCanvas = screen.queryAllByTestId('treeitem-section')[1];
        expect(firstCanvas.children).toHaveLength(2);
        expect(firstCanvas.children[0]).toHaveTextContent('1.Lunchroom Manners11:00');
        expect(firstCanvas.children[0]).toHaveClass('ramp--structured-nav__section-title active');
        expect(firstCanvas.children[1]).toHaveClass('collapse-expand-button');
      });
    });

    describe('with structures without Canvas references for sections', () => {
      beforeEach(() => {
        const NavWithPlayer = withPlayerProvider(StructuredNavigation, {
          initialState: {},
        });
        const NavWithManifest = withManifestProvider(NavWithPlayer, {
          initialState: { ...manifestState(manifestWoCanvasRefs) },
        });
        render(
          <ErrorBoundary>
            <NavWithManifest />
          </ErrorBoundary>
        );
      });

      test('renders successfully', () => {
        expect(screen.queryByTestId('structured-nav')).toBeInTheDocument();
      });

      test('returns a list of sections when structures are present in the manifest', () => {
        expect(screen.getAllByTestId('nested-tree').length).toBeGreaterThan(0);
        expect(screen.queryAllByTestId('treeitem-section')).toHaveLength(2);
      });

      test('first item is a section title as a span', () => {
        const sections = screen.queryAllByTestId('treeitem-section');
        expect(sections.length).toBe(2);
        expect(sections[0].children[0]).toHaveTextContent('1.CD1 - Mahler, Symphony No.309:32');

        // Two sections w/o Canvas references are rendered as text
        expect(screen.queryAllByTestId('treeitem-section-span').length).toBe(2);

        expect(screen.queryAllByTestId('tree-item')).toHaveLength(14);
        const treeItems = screen.getAllByTestId('tree-item');
        expect(treeItems[0]).toHaveAttribute('data-label', 'CD1 - Mahler, Symphony No.3');

        expect(treeItems[1]).toHaveTextContent('1.Track 1. I. Kraftig (06:14)');
        expect(treeItems[1]).toHaveClass('ramp--structured-nav__tree-item');
      });
    });

    describe('with structures with behavior=top in the root Range', () => {
      beforeEach(() => {
        const NavWithPlayer = withPlayerProvider(StructuredNavigation, {
          initialState: {},
        });
        const NavWithManifest = withManifestProvider(NavWithPlayer, {
          initialState: { ...manifestState(manifestWoCanvasRefs) },
        });
        render(
          <ErrorBoundary>
            <NavWithManifest />
          </ErrorBoundary>
        );
      });

      test('renders successfully without root Range', () => {
        expect(screen.queryByTestId('structured-nav'));
        expect(screen.getByTestId('structured-nav')).toHaveClass('ramp--structured-nav__content');
      });

      test('returns a list of sections when structures are present in the manifest', () => {
        expect(screen.getAllByTestId('nested-tree').length).toBeGreaterThan(0);
        expect(screen.queryAllByTestId('treeitem-section')).toHaveLength(2);
      });

      test('does not render root Range with behavior set to top', () => {
        expect(screen.queryByText('Symphony no. 3 - Mahler, Gustav')).toBeNull();
      });

      test('renders top Range\'s descendants as canvas items', () => {
        const canvasItems = screen.queryAllByTestId('treeitem-section');

        expect(canvasItems).toHaveLength(2);
        expect(canvasItems[0]).toHaveTextContent('CD1 - Mahler, Symphony No.3');
        expect(canvasItems[1]).toHaveTextContent('CD2 - Mahler, Symphony No.3 (cont.)');
      });
    });

    describe('with structures with root Range for a single Canvas', () => {
      beforeEach(() => {
        const NavWithPlayer = withPlayerProvider(StructuredNavigation, {
          initialState: {},
        });
        const NavWithManifest = withManifestProvider(NavWithPlayer, {
          initialState: { ...manifestState(singleCanvasManifest) },
        });
        render(
          <ErrorBoundary>
            <NavWithManifest />
          </ErrorBoundary>
        );
      });

      test('renders successfully with root Range as a Canvas', () => {
        expect(screen.queryByTestId('structured-nav'));
        expect(screen.getByTestId('structured-nav')).toHaveClass(
          'ramp--structured-nav__content'
        );
      });

      test('returns a list of sections when structures are present in the manifest', () => {
        expect(screen.getAllByTestId('nested-tree').length).toBeGreaterThan(0);
        expect(screen.queryAllByTestId('treeitem-section')).toHaveLength(1);
      });

      test('renders root as a Canvas using a span', () => {
        expect(screen.queryAllByTestId('treeitem-section-span')).toHaveLength(1);
        expect(screen.getByTestId('treeitem-section-span'))
          .toHaveTextContent("Gaetano Donizetti, L'Elisir D'Amore");
        expect(screen.getByTestId('treeitem-section-span'))
          .toHaveClass('ramp--structured-nav__section-title not-clickable');

        expect(screen.queryAllByTestId('tree-item')).toHaveLength(5);
        const firstTreeItem = screen.getAllByTestId('tree-item')[1];
        expect(firstTreeItem).toHaveTextContent('Atto Primo');
        expect(firstTreeItem).toHaveClass('ramp--structured-nav__tree-item');
      });

      test('renders root Range\'s descendants w/o Canvas refs as titles', () => {
        expect(screen.queryAllByTestId('tree-group').length).toBeGreaterThan(0);

        // The first level of nodes has 2 children referencing to canvases
        expect(screen.getAllByTestId('tree-group')[0].children).toHaveLength(2);
        const titles = screen.getAllByTestId('tree-group')[0].children;

        // The first item w/o Canvas reference is displayed as a Span
        expect(titles[0]).toHaveTextContent('Atto Primo');
        expect(titles[0].children).toHaveLength(2);
        expect(titles[0].children[0].tagName).toBe('SPAN');
        // First title has 2 timespans nested within
        expect(titles[0].children[1].tagName).toBe('UL');
        expect(titles[0].children[1].children).toHaveLength(2);

        // The second item with Canvas reference is displayed as an Anchor
        expect(titles[1]).toHaveTextContent('Atto Secondo');
        expect(titles[1].children).toHaveLength(2);
        expect(titles[1].children[1].tagName).toBe('A');
      });
    });

    describe('with structures with behavior="thumbnail-nav" in the root Range', () => {
      beforeEach(() => {
        const NavWithPlayer = withPlayerProvider(StructuredNavigation, {
          initialState: {},
          showAllSectionsButton: true
        });
        const NavWithManifest = withManifestProvider(NavWithPlayer, {
          initialState: { ...manifestState(thumbnailNavStructure) },
        });
        render(
          <ErrorBoundary>
            <NavWithManifest />
          </ErrorBoundary>
        );
      });

      test('renders component', () => {
        expect(screen.queryByTestId('structured-nav')).toBeInTheDocument();
      });

      test('renders a section for each Canvas in the Manifest (ToC)', () => {
        expect(screen.queryByTestId('nested-tree')).toBeInTheDocument();
        expect(screen.queryByText(/There are no structures in the Manifest/)).not.toBeInTheDocument();

        const sections = screen.getAllByTestId('treeitem-section-button');
        expect(sections).toHaveLength(2);
        expect(sections[0]).toHaveTextContent('1.Section 109:32');
        expect(sections[1]).toHaveTextContent('2.Section 209:32');
      });

      test('renders the sections heading without collapse/expand all buttons', () => {
        expect(screen.getByTestId('sections-heading-text')).toHaveTextContent('2 Sections');
        expect(screen.queryByTestId('collapse-expand-all-btn')).not.toBeInTheDocument();
      });
    });

    describe('without structures', () => {
      const handleClickMock = jest.fn();

      beforeEach(() => {
        jest.spyOn(hooks, 'useActiveStructure').mockImplementation(() => ({
          handleClick: handleClickMock
        }));

        let manifestWithoutStructures = cloneDeep(manifest);
        delete manifestWithoutStructures.structures;

        // Example of how to wrap tests with a "combo Provider" helper
        const NavWithPlayerAndManifest = withManifestAndPlayerProvider(
          StructuredNavigation,
          {
            initialManifestState: { ...manifestState(manifestWithoutStructures) },
            initialPlayerState: {},
            showAllSectionsButton: true
          }
        );
        render(
          <ErrorBoundary>
            <NavWithPlayerAndManifest />
          </ErrorBoundary>);
      });

      afterEach(() => handleClickMock.mockClear());
      afterAll(() => jest.spyOn(hooks, 'useActiveStructure').mockRestore());

      test('renders a section for each Canvas in the Manifest (ToC)', () => {
        expect(screen.queryByTestId('nested-tree')).toBeInTheDocument();
        expect(screen.queryByText(/There are no structures in the Manifest/)).not.toBeInTheDocument();

        const sections = screen.getAllByTestId('treeitem-section-button');
        expect(sections).toHaveLength(2);
        expect(sections[0]).toHaveTextContent('1.Lunchroom Manners11:00');
        expect(sections[1]).toHaveTextContent('2.Lunchroom Manners 211:00');
      });

      test('renders the sections heading without collapse/expand all buttons', () => {
        expect(screen.getByTestId('sections-heading-text')).toHaveTextContent('2 Sections');
        expect(screen.queryByTestId('collapse-expand-all-btn')).not.toBeInTheDocument();
      });

      test('loads the relevant Canvas on click', () => {
        fireEvent.click(screen.getAllByTestId('treeitem-section-button')[1]);
        expect(handleClickMock).toHaveBeenCalledTimes(1);
      });

      test('moves focus to next section on "ArrowDown" keypress and loads Canvas on "Enter"', () => {
        const structuredNav = screen.getByTestId('structured-nav');

        // Set focus to structure nav container
        structuredNav.focus();

        // Move focus to the second section in structure by pressing 'ArrowDown' twice
        fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
        fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });

        const secondSection = screen.getAllByTestId('treeitem-section-button')[1];
        expect(secondSection).toHaveFocus();

        // Press 'Enter' once when focus is on second section
        fireEvent.keyDown(secondSection, { key: 'Enter', keyCode: 13 });
        expect(handleClickMock).toHaveBeenCalledTimes(1);
      });
    });

    test('without Canvases renders the no structures message', () => {
      const NavWithPlayerAndManifest = withManifestAndPlayerProvider(StructuredNavigation, {
        initialManifestState: { ...manifestState(emptyManifest, 0) },
        initialPlayerState: {},
      });
      render(
        <ErrorBoundary>
          <NavWithPlayerAndManifest />
        </ErrorBoundary>
      );

      expect(screen.queryByTestId('nested-tree')).not.toBeInTheDocument();
      expect(screen.queryByText(/There are no structures in the Manifest/)).toBeInTheDocument();
    });
  });

  test('without manifest', () => {
    const NavWithoutManifest = withManifestAndPlayerProvider(
      StructuredNavigation,
      { initialManifestState: { manifest: null, playlist: { isPlaylist: false } } }
    );
    render(
      <ErrorBoundary>
        <NavWithoutManifest />
      </ErrorBoundary>
    );

    expect(screen.queryByTestId('nested-tree')).not.toBeInTheDocument();
    expect(screen.getByText(/No manifest - Please provide a valid manifest./));
  });

  describe('structure with an invalid media fragment', () => {
    test('logs an error', () => {
      const NavWithInvalidFragment = withManifestAndPlayerProvider(
        StructuredNavigation,
        {
          initialManifestState: { ...manifestState(invalidStructure) },
          initialPlayerState: {},
        }
      );
      render(
        <ErrorBoundary>
          <NavWithInvalidFragment />
        </ErrorBoundary>
      );

      waitFor(() => {
        expect(console.error).toHaveBeenCalledTimes(1);
        expect(console.error).toHaveBeenCalledWith(
          'iiif-parser -> getStructureRanges() -> error parsing structures'
        );
      });
    });
  });

  describe('with a playlist manifest', () => {
    describe('with structures', () => {
      describe('renders', () => {
        beforeEach(() => {
          const NavWithPlayerAndManifest = withManifestAndPlayerProvider(StructuredNavigation, {
            initialManifestState: { ...manifestState(playlist, 0, true), canvasIsEmpty: true },
            initialPlayerState: {},
          });
          render(
            <ErrorBoundary>
              <NavWithPlayerAndManifest />
            </ErrorBoundary>
          );
        });

        test('successfully', () => {
          expect(screen.queryByTestId('structured-nav'));
          expect(screen.getByTestId('structured-nav')).toHaveClass(
            'ramp--structured-nav__content playlist-items'
          );
        });

        test('all playlist items', () => {
          // No nested items
          expect(screen.queryAllByTestId('tree-group').length).toBe(0);
          // Has linked leaf nodes for each playlist item
          expect(screen.queryAllByTestId('tree-item')).toHaveLength(6);
          expect(screen.queryAllByTestId('tree-item')[2]).toHaveTextContent('Playlist Item 1');
        });

        test('a clickable playlist item for a clipped item', () => {
          const screenReaderElement = screen.getByTestId('structured-nav')
            .querySelector('[aria-live="assertive"');
          const playlistItem = screen.getAllByTestId('tree-item')[4];
          expect(playlistItem).toHaveTextContent('5.Playlist Item 3 (00:05)');
          fireEvent.click(playlistItem.children[1]);
          expect(screenReaderElement).toHaveTextContent('Player seeked to 35 seconds in Canvas 5');
        });

        test('lock icon for inaccessible items', () => {
          expect(screen.queryAllByTestId('tree-item')[0]).toHaveTextContent('Restricted Item');
          // SVG icon with class is displayed
          expect(screen.queryAllByTestId('tree-item')[0].children[1].children[0])
            .toHaveClass('structure-item-locked');
        });

        test('no root Range', () => {
          expect(screen.queryByText('Playlist Manifest')).toBeNull();
        });

        test('playlist items with related aria-labels', () => {
          const playlistItems = screen.getAllByTestId('tree-item');

          expect(playlistItems[0].children[1]).toHaveAttribute('aria-label',
            'Restricted playlist item 1. Restricted Item starts a 10 second timer to auto-advance to next playlist item');
          expect(playlistItems[2].children[1]).toHaveAttribute('aria-label',
            'Playlist item 3. Playlist Item 1 00:32 starting at 0 seconds');
        });
      });

      describe('handles Canvas switches', () => {
        const handleClickMock = jest.fn();

        beforeEach(() => {
          jest.spyOn(hooks, 'useActiveStructure').mockImplementation(() => ({
            handleClick: handleClickMock,
            isPlaylist: true,
          }));

          let playlistWoStructures = cloneDeep(playlist);
          delete playlistWoStructures.structures;

          const NavWithPlayerAndManifest = withManifestAndPlayerProvider(StructuredNavigation, {
            initialManifestState: { ...manifestState(playlistWoStructures, 0, true), canvasIsEmpty: true },
            initialPlayerState: {},
            showAllSectionsButton: true
          });
          render(
            <ErrorBoundary>
              <NavWithPlayerAndManifest />
            </ErrorBoundary>
          );
        });

        afterEach(() => handleClickMock.mockClear());
        afterAll(() => jest.spyOn(hooks, 'useActiveStructure').mockRestore());

        test('on click', () => {
          fireEvent.click(screen.getAllByTestId('tree-item')[3].children[1]);
          expect(handleClickMock).toHaveBeenCalledTimes(1);
        });

        test('on "ArrowDown" and "Space" keypress respectively', () => {
          const structuredNav = screen.getByTestId('structured-nav');

          // Set focus to structure nav container
          structuredNav.focus();

          // Move focus to the fourth playlist item in structure by pressing 'ArrowDown' 4x to reach 4th item
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });

          const fourthPlaylistItem = screen.getAllByTestId('tree-item')[3].children[1];
          expect(fourthPlaylistItem).toHaveFocus();

          // Press 'Space' once when focus is on 4th playlist item
          fireEvent.keyDown(fourthPlaylistItem, { key: 'Enter', keyCode: 32 });
          expect(handleClickMock).toHaveBeenCalledTimes(1);
        });
      });
    });

    describe('without structures', () => {
      describe('renders', () => {
        beforeEach(() => {
          let playlistWoStructures = cloneDeep(playlist);
          delete playlistWoStructures.structures;

          const NavWithPlayerAndManifest = withManifestAndPlayerProvider(StructuredNavigation, {
            initialManifestState: { ...manifestState(playlistWoStructures, 0, true), canvasIsEmpty: true },
            initialPlayerState: {},
            showAllSectionsButton: true
          });
          render(
            <ErrorBoundary>
              <NavWithPlayerAndManifest />
            </ErrorBoundary>
          );
        });

        test('successfully', () => {
          expect(screen.queryByTestId('structured-nav'));
          expect(screen.getByTestId('structured-nav')).toHaveClass(
            'ramp--structured-nav__content playlist-items'
          );
        });

        test('a playlist item for each Canvas in the Manifest (ToC)', () => {
          expect(screen.queryByTestId('nested-tree')).toBeInTheDocument();
          expect(screen.queryByText(/There are no structures in the Manifest/)).not.toBeInTheDocument();

          // No nested items
          expect(screen.queryAllByTestId('tree-group').length).toBe(0);
          // Has linked leaf nodes for each playlist item
          expect(screen.queryAllByTestId('tree-item')).toHaveLength(6);

          const playlistItems = screen.getAllByTestId('tree-item');
          expect(playlistItems).toHaveLength(6);
          expect(playlistItems[0]).toHaveTextContent('1.Restricted Item');
          expect(playlistItems[1]).toHaveTextContent('2.Restricted Item 2');
          expect(playlistItems[2]).toHaveTextContent('3.Volleyball for boys (00:32)');
          expect(playlistItems[3]).toHaveTextContent('4.Lunchroom Manners (09:32)');
        });

        test('a clickable playlist item for a clipped item', () => {
          const screenReaderElement = screen.getByTestId('structured-nav')
            .querySelector('[aria-live="assertive"');
          const playlistItem = screen.getAllByTestId('tree-item')[4];
          expect(playlistItem).toHaveTextContent('5.Volleyball for boys (00:05)');
          fireEvent.click(playlistItem.children[1]);
          expect(screenReaderElement).toHaveTextContent('Player seeked to 35 seconds in Canvas 5');
        });

        test('playlist items with related aria-labels', () => {
          const playlistItems = screen.getAllByTestId('tree-item');

          expect(playlistItems[0].children[1]).toHaveAttribute('aria-label',
            'Restricted playlist item 1. Restricted Item starts a 10 second timer to auto-advance to next playlist item');
          expect(playlistItems[2].children[1]).toHaveAttribute('aria-label',
            'Playlist item 3. Volleyball for boys 00:32 starting at 0 seconds');
        });

        test('the clipped duration for playlist items with mediafragment', () => {
          const playlistItems = screen.getAllByTestId('tree-item');

          expect(playlistItems[2]).toHaveTextContent('3.Volleyball for boys (00:32)');
          expect(playlistItems[4]).toHaveTextContent('5.Volleyball for boys (00:05)');
        });

        test('lock icon for inaccessible items', () => {
          const playlistItems = screen.getAllByTestId('tree-item');

          expect(playlistItems[0]).toHaveTextContent('Restricted Item');
          // SVG icon with class is displayed
          expect(playlistItems[0].children[1].children[0])
            .toHaveClass('structure-item-locked');

          expect(playlistItems[5]).toHaveTextContent('Restricted Item');
          // SVG icon with class is displayed
          expect(playlistItems[5].children[1].children[0])
            .toHaveClass('structure-item-locked');
        });

        test('playlist items without a sections heading', () => {
          expect(screen.queryByTestId('sections-heading-text')).not.toBeInTheDocument();
          expect(screen.queryByTestId('collapse-expand-all-btn')).not.toBeInTheDocument();
        });
      });

      describe('handles Canvas switches', () => {
        const handleClickMock = jest.fn();

        beforeEach(() => {
          jest.spyOn(hooks, 'useActiveStructure').mockImplementation(() => ({
            handleClick: handleClickMock,
            isPlaylist: true,
          }));

          let playlistWoStructures = cloneDeep(playlist);
          delete playlistWoStructures.structures;

          const NavWithPlayerAndManifest = withManifestAndPlayerProvider(StructuredNavigation, {
            initialManifestState: { ...manifestState(playlistWoStructures, 0, true), canvasIsEmpty: true },
            initialPlayerState: {},
            showAllSectionsButton: true
          });
          render(
            <ErrorBoundary>
              <NavWithPlayerAndManifest />
            </ErrorBoundary>
          );
        });

        afterEach(() => handleClickMock.mockClear());
        afterAll(() => jest.spyOn(hooks, 'useActiveStructure').mockRestore());

        test('on click', () => {
          fireEvent.click(screen.getAllByTestId('tree-item')[3].children[1]);
          expect(handleClickMock).toHaveBeenCalledTimes(1);
        });

        test('on "ArrowDown" and "Space" keypress respectively', () => {
          const structuredNav = screen.getByTestId('structured-nav');

          // Set focus to structure nav container
          structuredNav.focus();

          // Move focus to the fourth playlist item in structure by pressing 'ArrowDown' 4x to reach 4th item
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });

          const fourthPlaylistItem = screen.getAllByTestId('tree-item')[3].children[1];
          expect(fourthPlaylistItem).toHaveFocus();

          // Press 'Space' once when focus is on 4th playlist item
          fireEvent.keyDown(fourthPlaylistItem, { key: 'Enter', keyCode: 32 });
          expect(handleClickMock).toHaveBeenCalledTimes(1);
        });
      });
    });
  });

  test('without Canvases renders the no structures message', () => {
    const NavWithPlayerAndManifest = withManifestAndPlayerProvider(StructuredNavigation, {
      initialManifestState: { ...manifestState(emptyPlaylist, 0, true) },
      initialPlayerState: {},
    });
    render(
      <ErrorBoundary>
        <NavWithPlayerAndManifest />
      </ErrorBoundary>
    );

    expect(screen.queryByTestId('nested-tree')).not.toBeInTheDocument();
    expect(screen.queryByText(/There are no structures in the Manifest/)).toBeInTheDocument();
  });

  test('renders scroll to see more', () => {
    const NavWithPlayer = withPlayerProvider(StructuredNavigation, {
      initialState: {},
    });
    const NavWithManifest = withManifestProvider(NavWithPlayer, {
      initialState: { ...manifestState(manifest) },
    });
    render(
      <ErrorBoundary>
        <NavWithManifest />
      </ErrorBoundary>
    );
    expect(screen.queryByText('Scroll to see more')).toBeInTheDocument();
  });

  describe('collapse/expand all sections button', () => {
    describe('with prop showAllSectionsButton=true', () => {
      const props = { showAllSectionsButton: true };
      describe('with a manifest w/ collapsible structures', () => {
        beforeEach(() => {
          const NavWithProviders = withManifestAndPlayerProvider(StructuredNavigation, {
            initialManifestState: { ...manifestState(manifestWoCanvasRefs) },
            initialPlayerState: {},
            ...props,
          });
          render(
            <ErrorBoundary>
              <NavWithProviders />
            </ErrorBoundary>
          );
        });

        test('renders successfully', () => {
          expect(screen.queryByTestId('sections-heading-text')).toBeInTheDocument();
          expect(screen.getByTestId('sections-heading-text')).toHaveTextContent('2 Sections');
          expect(screen.queryByTestId('collapse-expand-all-btn')).toBeInTheDocument();
          expect(screen.getByText('Close Sections')).toBeInTheDocument();
          // Has multiple collapsible sections
          expect(screen.queryAllByTestId('section-collapse-icon').length).toEqual(2);
        });

        test('with sections expanded on inital render', () => {
          expect(screen.queryByTestId('collapse-expand-all-btn')).toBeInTheDocument();
          expect(screen.getByText('Close Sections')).toBeInTheDocument();
          expect(screen.queryByTestId('collapse-expand-all-btn').children[0]).toHaveClass('arrow up');

          // Has multiple collapsible sections
          expect(screen.queryAllByTestId('section-collapse-icon').length).toEqual(2);
          expect(screen.queryAllByTestId('section-collapse-icon')[1].children[0]).toHaveClass('arrow up');
        });

        test('collapses all sections on click', () => {
          expect(screen.queryByTestId('collapse-expand-all-btn')).toBeInTheDocument();
          const collapseExpandAll = screen.getByTestId('collapse-expand-all-btn');
          expect(screen.getByText('Close Sections')).toBeInTheDocument();
          expect(collapseExpandAll.children[0]).toHaveClass('arrow up');

          // Has multiple collapsible sections expanded by default
          expect(screen.queryAllByTestId('section-collapse-icon').length).toEqual(2);
          const collapseSectionBtns = screen.queryAllByTestId('section-collapse-icon');
          expect(collapseSectionBtns[0].children[0]).toHaveClass('arrow up');
          expect(collapseSectionBtns[1].children[0]).toHaveClass('arrow up');

          fireEvent.click(collapseExpandAll);

          expect(screen.getByText('Expand Sections')).toBeInTheDocument();
          expect(collapseExpandAll.children[0]).toHaveClass('arrow down');
          expect(collapseSectionBtns[0].children[0]).toHaveClass('arrow down');
          expect(collapseSectionBtns[1].children[0]).toHaveClass('arrow down');
        });

        test('collapses all section on ArrowLeft keydown event', () => {
          const collapseExpandAll = screen.getByTestId('collapse-expand-all-btn');
          expect(collapseExpandAll).toHaveTextContent('Close Sections');
          // Press 'ArrowLeft' key
          fireEvent.keyDown(collapseExpandAll, { key: 'ArrowLeft', keyCode: 37 });
          // Toggles the button text
          expect(collapseExpandAll).toHaveTextContent('Expand Sections');
        });

        test('does nothing on ArrowRight keydown event when sections are expanded', () => {
          const collapseExpandAll = screen.getByTestId('collapse-expand-all-btn');
          expect(collapseExpandAll).toHaveTextContent('Close Sections');
          // Press 'ArrowRight' key
          fireEvent.keyDown(collapseExpandAll, { key: 'ArrowRight', keyCode: 39 });
          // Does not toggle the button text
          expect(collapseExpandAll).toHaveTextContent('Close Sections');
        });

        test('expands all section on ArrowRight keydown event', () => {
          const collapseExpandAll = screen.getByTestId('collapse-expand-all-btn');
          expect(collapseExpandAll).toHaveTextContent('Close Sections');
          // Press 'ArrowLeft' key
          fireEvent.keyDown(collapseExpandAll, { key: 'ArrowLeft', keyCode: 37 });
          // Toggles the button text
          expect(collapseExpandAll).toHaveTextContent('Expand Sections');
          // Press 'ArrowRight' key
          fireEvent.keyDown(collapseExpandAll, { key: 'ArrowRight', keyCode: 39 });
          // Toggles the button text
          expect(collapseExpandAll).toHaveTextContent('Close Sections');
        });
      });

      test('does not render for manifest w/o collapsible structures', () => {
        const NavWithProviders = withManifestAndPlayerProvider(StructuredNavigation, {
          initialManifestState: { ...manifestState(nonCollapsibleStructure) },
          initialPlayerState: {},
          ...props,
        });
        render(
          <ErrorBoundary>
            <NavWithProviders />
          </ErrorBoundary>
        );

        expect(screen.queryByTestId('sections-heading-text')).toBeInTheDocument();
        expect(screen.getByTestId('sections-heading-text')).toHaveTextContent('Sections');
        expect(screen.queryByTestId('collapse-expand-all-btn')).not.toBeInTheDocument();
        // Do not have collapsible structure
        expect(screen.queryAllByTestId('section-collapse-icon').length).toEqual(0);
        expect(screen.getAllByTestId('tree-item').length).toEqual(3);
      });

      test('does not render for playlist manifest w/ structures', () => {
        const NavWithProviders = withManifestAndPlayerProvider(StructuredNavigation, {
          initialManifestState: { ...manifestState(playlist, 0, true) },
          initialPlayerState: {},
          ...props,
        });
        render(
          <ErrorBoundary>
            <NavWithProviders />
          </ErrorBoundary>
        );

        expect(screen.queryByTestId('collapse-expand-all-btn')).not.toBeInTheDocument();
        // Do not have collapsible sections
        expect(screen.queryAllByTestId('section-collapse-icon').length).toEqual(0);
        expect(screen.getAllByTestId('tree-item').length).toEqual(6);
      });

      test('does not render for a manifest w/ a single section', () => {
        const NavWithProviders = withManifestAndPlayerProvider(StructuredNavigation, {
          initialManifestState: { ...manifestState(singleCanvasManifest) },
          initialPlayerState: {},
          ...props,
        });
        render(
          <ErrorBoundary>
            <NavWithProviders />
          </ErrorBoundary>
        );

        expect(screen.queryByTestId('collapse-expand-all-btn')).not.toBeInTheDocument();
        // Do not have collapsible sections
        expect(screen.queryAllByTestId('section-collapse-icon').length).toEqual(0);
        expect(screen.getAllByTestId('tree-item').length).toEqual(5);
      });
    });

    describe('with prop showAllSectionsButton=false (default)', () => {
      test('does not render for manifest w/ collapsible structures', () => {
        const NavWithProviders = withManifestAndPlayerProvider(StructuredNavigation, {
          initialManifestState: { ...manifestState(manifestWoCanvasRefs) },
          initialPlayerState: {},
        });
        render(
          <ErrorBoundary>
            <NavWithProviders />
          </ErrorBoundary>
        );

        expect(screen.queryByTestId('collapse-expand-all-btn')).not.toBeInTheDocument();
        // Has multiple collapsible sections
        expect(screen.queryAllByTestId('section-collapse-icon').length).toEqual(2);
      });

      test('does not render for manifest w/o collapsible structures', () => {
        const NavWithProviders = withManifestAndPlayerProvider(StructuredNavigation, {
          initialManifestState: { ...manifestState(nonCollapsibleStructure) },
          initialPlayerState: {},
        });
        render(
          <ErrorBoundary>
            <NavWithProviders />
          </ErrorBoundary>
        );

        expect(screen.queryByTestId('collapse-expand-all-btn')).not.toBeInTheDocument();
        // Do not have collapsible structure
        expect(screen.queryAllByTestId('section-collapse-icon').length).toEqual(0);
      });
    });
  });

  test('highlights the first item as active on load', () => {
    const NavWithPlayer = withPlayerProvider(StructuredNavigation, {
      initialState: {},
    });
    const NavWithManifest = withManifestProvider(NavWithPlayer, {
      initialState: {
        ...manifestState(manifestWoCanvasRefs),
        currentNavItem: {
          label: 'Track 1. I. Kraftig',
          canvasDuration: 572.034,
          isTitle: false,
          rangeId: 'https://example.com/sample/transcript-annotation/range/1-1',
          id: 'https://example.com/sample/transcript-annotation/canvas/1#t=0,374',
          isEmpty: false, isCanvas: false, items: [],
          itemIndex: 1, canvasIndex: 1,
        }
      },
    });
    render(
      <ErrorBoundary>
        <NavWithManifest />
      </ErrorBoundary>
    );

    expect(screen.queryAllByTestId('treeitem-section-span').length).toBe(2);

    expect(screen.queryAllByTestId('tree-item')).toHaveLength(14);
    const treeItems = screen.getAllByTestId('tree-item');
    expect(treeItems[0]).toHaveAttribute('data-label', 'CD1 - Mahler, Symphony No.3');
    // First item with Canvas info is highlighted
    expect(treeItems[1]).toHaveTextContent('1.Track 1. I. Kraftig (06:14)');
    expect(treeItems[1]).toHaveClass('ramp--structured-nav__tree-item active');
  });

  describe('provides keyboard nav according to tree view a11y design pattern', () => {
    describe('for nested structures', () => {
      const handleClickMock = jest.fn();
      let structuredNav, treeItems;
      const props = { showAllSectionsButton: true };
      beforeEach(() => {
        jest.spyOn(hooks, 'useActiveStructure').mockImplementation(() => ({
          handleClick: handleClickMock
        }));
        const NavWithPlayer = withPlayerProvider(StructuredNavigation, {
          ...props,
          initialState: {},
        });
        const NavWithManifest = withManifestProvider(NavWithPlayer, {
          initialState: { ...manifestState(manifest) },
        });
        render(
          <ErrorBoundary>
            <NavWithManifest />
          </ErrorBoundary>
        );
        treeItems = screen.getAllByTestId('tree-item');
      });

      afterAll(() => {
        jest.spyOn(hooks, 'useActiveStructure').mockRestore();
      });

      test('rendered as sections', () => {
        expect(screen.queryAllByTestId('tree-item').length).toEqual(21);
        expect(treeItems[0].children[1].children.length).toBe(2);

        expect(treeItems[0].children[1].children[0]).toHaveTextContent('Lunchroom Manners');
        expect(treeItems[0].children[1].children[1]).toHaveTextContent('Lunchroom Manners 2');

        const firstSection = treeItems[0].children[1].children[0];
        expect(firstSection.children).toHaveLength(2);

        const secondSection = treeItems[0].children[1].children[1];
        expect(secondSection.children).toHaveLength(1);
      });

      describe('when focused on an expanded section item', () => {
        beforeEach(() => {
          // Set focus to structure nav container
          structuredNav = screen.getByTestId('structured-nav');
          structuredNav.focus();
          // Move focus to the first section in structure by pressing ArrowDown twice
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
          treeItems = screen.getAllByTestId('tree-item');
        });

        test('first section with collapsible structure has focus', () => {
          const sectionButton = treeItems[1].children[0].children[0];
          const collapseIcon = treeItems[1].children[0].children[1];

          // First collapsible section has focus
          expect(sectionButton).toHaveTextContent('Lunchroom Manners');
          expect(sectionButton).toHaveFocus();

          // Nested child structure is expanded
          expect(collapseIcon.children[0]).toHaveClass('arrow up');
          expect(treeItems[1].children).toHaveLength(2);
          expect(treeItems[1].children[1].tagName).toEqual('UL');
        });

        test('ArrowLeft keydown event collapses the nested structure', () => {
          const sectionButton = treeItems[1].children[0].children[0];
          const collapseIcon = treeItems[1].children[0].children[1];

          fireEvent.keyDown(sectionButton, { key: 'ArrowLeft', keyCode: 37 });

          // Collapses on click and hides the nested child structure
          expect(collapseIcon.children[0]).toHaveClass('arrow down');
          expect(treeItems[1].children).toHaveLength(1);
        });

        test('ArrowRight keydown event moves focus to first child', () => {
          const sectionButton = treeItems[1].children[0].children[0];

          fireEvent.keyDown(sectionButton, { key: 'ArrowRight', keyCode: 39 });

          // Focus is moved from section button to its first child
          expect(sectionButton).not.toHaveFocus();
          expect(treeItems[1].querySelectorAll('a')[0]).toHaveFocus();
          expect(treeItems[1].children[1]).toHaveTextContent('Using Soap');
        });

        test('Enter keydown event loads media into the player', () => {
          const sectionButton = treeItems[1].children[0].children[0];
          // Press 'Enter' key
          fireEvent.keyDown(sectionButton, { key: 'Enter', keyCode: 13 });
          // Calls handleClick in useActiveStructure custom hook
          expect(handleClickMock).toHaveBeenCalled();
        });
      });

      describe('when focused on a timespan item', () => {
        const mockStopPropagation = jest.spyOn(Event.prototype, 'stopPropagation');
        beforeEach(() => {
          // Set focus to structure nav container
          structuredNav = screen.getByTestId('structured-nav');
          structuredNav.focus();
          // Move focus to the first section in structure by pressing ArrowDown thrice
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
          treeItems = screen.getAllByTestId('tree-item');
        });

        test('first child in first section has focus', () => {
          // First child is the 4th in the list because of 'Washing Hands' div
          const firstChildTracker = treeItems[3].children[0];
          const firstChildLink = treeItems[3].children[1];
          expect(firstChildTracker).toHaveClass('tracker');
          expect(firstChildLink).toHaveTextContent('Using Soap');
          expect(firstChildLink).toHaveFocus();
        });

        test('ArrowRight keydown event does nothing', () => {
          const firstChild = treeItems[3].children[1];
          // Press 'ArrowRight' key
          fireEvent.keyDown(firstChild, { key: 'ArrowRight', keyCode: 39 });
          expect(mockStopPropagation).toHaveBeenCalledTimes(1);
        });

        test('ArrowLeft keydown moves focus to section item', () => {
          const firstChild = treeItems[3].children[1];

          // Press 'ArrowDown' key moves focus to the next timespan: Rinsing Well
          fireEvent.keyDown(firstChild, { key: 'ArrowDown', keyCode: 40 });
          expect(treeItems[4].children[1]).toHaveFocus();
          expect(treeItems[4].children[1]).toHaveTextContent('Rinsing Well');

          // Press 'ArrowLeft' key moves focus to the parent section: Lunchroom Manners
          fireEvent.keyDown(treeItems[4].children[1], { key: 'ArrowLeft', keyCode: 37 });

          expect(treeItems[4].children[1]).not.toHaveFocus();
          expect(treeItems[1].children[0].children[0]).toHaveFocus();
          expect(treeItems[1].children[0].children[0]).toHaveTextContent('Lunchroom Manners');
        });

        test('ArrowDown keydown event moves focus to next timespan', () => {
          const firstChild = treeItems[3].children[1];
          expect(firstChild).toHaveFocus();
          // Press 'ArrowDown' key moves focus to the next timespan: Rinsing Well
          fireEvent.keyDown(firstChild, { key: 'ArrowDown', keyCode: 40 });

          // Focus is moved from the first child to next
          expect(firstChild).not.toHaveFocus();
          expect(treeItems[4].children[1]).toHaveFocus();
          expect(treeItems[4].children[1]).toHaveTextContent('Rinsing Well');
        });

        test('Space keydown event activates the timespan', () => {
          const firstChild = treeItems[3].children[1];
          expect(firstChild).toHaveFocus();
          // Press 'ArrowDown' key
          fireEvent.keyDown(firstChild, { key: 'ArrowDown', keyCode: 40 });

          // Focus is moved from the first child to next
          expect(firstChild).not.toHaveFocus();
          expect(treeItems[4].children[1]).toHaveFocus();
          expect(treeItems[4].children[1]).toHaveTextContent('Rinsing Well');

          fireEvent.keyDown(treeItems[4].children[1], { key: '', code: 'Space', keyCode: 32 });

          expect(handleClickMock).toHaveBeenCalledTimes(1);
        });
      });

      describe('when focused on a non-collapsible section item', () => {
        beforeEach(() => {
          // Collapse all sections
          const collapseExpandAll = screen.getByTestId('collapse-expand-all-btn');
          fireEvent.click(collapseExpandAll);

          // Set focus to structure nav container
          structuredNav = screen.getByTestId('structured-nav');
          structuredNav.focus();

          // Move focus to the first section in structure by pressing ArrowDown thrice
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
          treeItems = screen.getAllByTestId('tree-item');
        });

        test('second section without collapsible structure has focus', () => {
          const sectionButton = treeItems[2].children[0].children[0];
          expect(sectionButton).toHaveTextContent('Lunchroom Manners 2');
          expect(sectionButton).toHaveFocus();

          // Does not have nested children
          expect(treeItems[2].children[0].children).toHaveLength(1);
        });

        test('ArrowRight keydown event does not do anything', () => {
          const sectionButton = treeItems[2].children[0].children[0];
          // Press 'ArrowRight' key
          fireEvent.keyDown(sectionButton, { key: 'ArrowRight', keyCode: 39 });
          // Calls handleClick in useActiveStructure custom hook
          expect(handleClickMock).not.toHaveBeenCalled();
        });

        test('Enter keydown event loads media into the player', () => {
          const sectionButton = treeItems[2].children[0].children[0];
          // Press 'Enter' key
          fireEvent.keyDown(sectionButton, { key: 'Enter', keyCode: 13 });
          // Calls handleClick in useActiveStructure custom hook
          expect(handleClickMock).toHaveBeenCalled();
        });
      });

      describe('when focused on a collapsed section item', () => {
        let sectionButton, collapseIcon;
        beforeEach(() => {
          // Set focus to structure nav container
          structuredNav = screen.getByTestId('structured-nav');
          structuredNav.focus();
          // Move focus to the first section in structure by pressing ArrowDown twice
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
          fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });

          treeItems = screen.getAllByTestId('tree-item');
          sectionButton = treeItems[1].children[0].children[0];
          collapseIcon = treeItems[1].children[0].children[1];
          // Collapse the section
          fireEvent.keyDown(sectionButton, { key: 'ArrowLeft', keyCode: 37 });
        });

        test('renders successfully', () => {
          // First collapsible section has focus
          expect(sectionButton).toHaveTextContent('Lunchroom Manners');
          expect(sectionButton).toHaveFocus();

          // Nested child structure is collapsed
          expect(collapseIcon.children[0]).toHaveClass('arrow down');
          expect(treeItems[1].children).toHaveLength(1);
        });

        test('first ArrowRight keydown event expands the section without activation', () => {
          fireEvent.keyDown(sectionButton, { key: 'ArrowRight', keyCode: 39 });

          // Keeps the focus on section button and expands the section
          expect(sectionButton).toHaveFocus();
          expect(treeItems[1].children).toHaveLength(2);
          expect(collapseIcon.children[0]).toHaveClass('arrow up');
          expect(handleClickMock).not.toHaveBeenCalled();
        });
      });
    });

    test('moves focus to the last item on "ArrowUp" keypress after initial component focus', () => {
      const NavWithPlayer = withPlayerProvider(StructuredNavigation, {
        showAllSectionsButton: true,
        initialState: {},
      });
      const NavWithManifest = withManifestProvider(NavWithPlayer, {
        initialState: { ...manifestState(singleCanvasManifest) },
      });
      render(
        <ErrorBoundary>
          <NavWithManifest />
        </ErrorBoundary>
      );
      const structuredNav = screen.getByTestId('structured-nav');
      structuredNav.focus();

      fireEvent.keyDown(structuredNav, { key: 'ArrowUp', keyCode: 38 });

      expect(screen.queryByText(/Atto Secondo/)).toBeInTheDocument();
      const lastTimespan = screen.getByText(/Atto Secondo/).parentElement;
      expect(lastTimespan).toHaveFocus();
    });
  });

  describe('renders out-of-range timespan', () => {
    let structuredNav;
    beforeEach(() => {
      const NavWithPlayer = withPlayerProvider(StructuredNavigation, {
        showAllSectionsButton: true,
        initialState: {},
      });
      const NavWithManifest = withManifestProvider(NavWithPlayer, {
        initialState: { ...manifestState(outOfRangeManifest) },
      });
      render(
        <ErrorBoundary>
          <NavWithManifest />
        </ErrorBoundary>
      );
      structuredNav = screen.getByTestId('structured-nav');
      structuredNav.focus();
    });

    test('as plain text with a tooltip', () => {
      expect(screen.queryByTestId('out-of-range-timespan')).toBeInTheDocument();
      expect(screen.queryByText(/Out of Range Timespan/)).toBeInTheDocument();

      const timespanWrapper = screen.getByTestId('out-of-range-timespan');
      expect(timespanWrapper.children).toHaveLength(2);

      // <span> elements with the text and tooltip
      const timespan = timespanWrapper.children[0];
      const tooltip = timespanWrapper.children[1];

      // First child is a <span> with the class 'not-clickable'
      expect(timespan.tagName).toEqual('SPAN');
      expect(timespan).toHaveClass('ramp--structured-nav__item-link not-clickable');
      // First child has a <span> child element with the label
      expect(timespan.children[0].tagName).toEqual('SPAN');
      expect(timespan.children[0]).toHaveClass('structured-nav__item-label');
      // Second child is a descriptive tooltip <span> element hidden by default
      expect(tooltip.tagName).toEqual('SPAN');
      expect(tooltip).toHaveClass('ramp--structured-nav__tooltip');
      expect(tooltip).not.toHaveClass('visible');
    });

    describe('and displays the description tooltip on', () => {
      let timespanWrapper, timespan, tooltip;
      beforeEach(() => {
        timespanWrapper = screen.getByTestId('out-of-range-timespan');
        // <span> elements with the text and tooltip
        timespan = timespanWrapper.children[0];
        tooltip = timespanWrapper.children[1];
      });

      test('keyboard focus on timespan', () => {
        expect(structuredNav).toHaveFocus();
        expect(timespan).toHaveTextContent(/Out of Range Timespan/);
        expect(tooltip).not.toHaveClass('visible');

        // Moves focus to the out-of-range timespan by pressing ArrowDown 3 times
        fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
        fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });
        fireEvent.keyDown(structuredNav, { key: 'ArrowDown', keyCode: 40 });

        expect(timespan).toHaveFocus();
        expect(timespan.tagName).toEqual('SPAN');
        expect(timespan).toHaveClass('not-clickable');

        expect(tooltip).toHaveClass('visible');
      });

      test('pointer hover over timepspan wrapper', () => {
        expect(structuredNav).toHaveFocus();
        expect(timespan).toHaveTextContent(/Out of Range Timespan/);
        expect(tooltip).not.toHaveClass('visible');

        fireEvent.mouseOver(timespanWrapper);

        expect(timespan).not.toHaveFocus();
        expect(tooltip).toHaveClass('visible');
      });
    });
  });

  describe('with a multi-part structure', () => {
    test('renders a link for each Canvas part in a multi item Range', () => {
      const NavWithProviders = withManifestAndPlayerProvider(StructuredNavigation, {
        initialManifestState: { ...manifestState(crossRangeManifest) },
        initialPlayerState: {},
      });
      render(
        <ErrorBoundary>
          <NavWithProviders />
        </ErrorBoundary>
      );

      const multiPartItem = screen.getAllByText(/Track spanning both sides/);
      expect(multiPartItem).toHaveLength(2);

      const firstPart = multiPartItem[0].parentElement;
      expect(firstPart.tagName).toBe('A');
      expect(firstPart.lastChild).toHaveClass('structure-item-cross-canvas');
      expect(firstPart).toHaveTextContent('2a.');
      expect(firstPart).toHaveAttribute(
        'href', expect.stringContaining('canvas/1#t=550,600')
      );

      const secondPart = multiPartItem[1].parentElement;
      expect(secondPart.tagName).toBe('A');
      expect(secondPart.lastChild).toHaveClass('structure-item-cross-canvas');
      expect(secondPart).toHaveTextContent('2b.');
      expect(secondPart).toHaveAttribute(
        'href', expect.stringContaining('canvas/2#t=0,100')
      );
    });

    test('applies structure highlights for each part on click', () => {
      const NavWithProviders = withManifestAndPlayerProvider(StructuredNavigation, {
        initialManifestState: { ...manifestState(crossRangeManifest) },
        initialPlayerState: {},
      });
      render(
        <ErrorBoundary>
          <NavWithProviders />
        </ErrorBoundary>
      );

      const multiPartItem = screen.getAllByText(/Track spanning both sides/);
      expect(multiPartItem).toHaveLength(2);

      const firstPart = multiPartItem[0].parentElement;
      const secondPart = multiPartItem[1].parentElement;

      fireEvent.click(secondPart);

      expect(secondPart.closest('li')).toHaveClass('ramp--structured-nav__tree-item active');
      expect(firstPart.closest('li')).not.toHaveClass('active');
    });

    test('renders an ordinary link for single item Range', () => {
      const NavWithProviders = withManifestAndPlayerProvider(StructuredNavigation, {
        initialManifestState: { ...manifestState(crossRangeManifest) },
        initialPlayerState: {},
      });
      render(
        <ErrorBoundary>
          <NavWithProviders />
        </ErrorBoundary>
      );

      const structureItem = screen.getAllByText(/Track within Side A/);
      expect(structureItem).toHaveLength(1);

      const canvasPart = structureItem[0].parentElement;
      expect(canvasPart.lastChild).not.toHaveClass('structure-item-cross-canvas');
      expect(canvasPart.lastChild).toHaveClass('structured-nav__item-label');
      expect(canvasPart).toHaveTextContent('1.Track within Side A (01:00)');
      expect(canvasPart).toHaveAttribute(
        'href', expect.stringContaining('canvas/1#t=0,60')
      );
    });

    test('applies structure higlights for oridinary item link click', () => {
      const NavWithProviders = withManifestAndPlayerProvider(StructuredNavigation, {
        initialManifestState: { ...manifestState(crossRangeManifest) },
        initialPlayerState: {},
      });
      render(
        <ErrorBoundary>
          <NavWithProviders />
        </ErrorBoundary>
      );
      const structureItem = screen.getAllByText(/Track within Side A/);
      expect(structureItem).toHaveLength(1);

      const canvasPart = structureItem[0].parentElement;
      fireEvent.click(canvasPart);

      expect(canvasPart.closest('li')).toHaveClass('ramp--structured-nav__tree-item active');

      const multiPartItem = screen.getAllByText(/Track spanning both sides/);
      expect(multiPartItem).toHaveLength(2);

      expect(multiPartItem[0].closest('li')).not.toHaveClass('active');
    });
  });

  describe('structure-only playback', () => {
    describe('doesn\'t render', () => {
      describe('both toggle and notice ', () => {
        test('with default structurePlayback value (false)', () => {
          const NavWithPlayer = withPlayerProvider(StructuredNavigation, {
            initialState: {},
          });
          const NavWithManifest = withManifestProvider(NavWithPlayer, {
            initialState: { ...manifestState(manifest) },
          });
          render(
            <ErrorBoundary>
              <NavWithManifest />
            </ErrorBoundary>
          );

          expect(screen.queryByTestId('structure-only-playback')).not.toBeInTheDocument();
          expect(screen.queryByTestId('structure-only-playback-notice')).not.toBeInTheDocument();
          expect(screen.queryByTestId('structure-only-playback-static-notice')).not.toBeInTheDocument();
        });

        test('when structurePlayback is turned ON with a Manifest without structures (ToC)', () => {
          const NavWithPlayer = withPlayerProvider(StructuredNavigation, {
            initialState: {}, structurePlayback: { toggleOn: true },
          });
          const NavWithManifest = withManifestProvider(NavWithPlayer, {
            initialState: { ...manifestState(manifestWoStructure) },
          });
          render(
            <ErrorBoundary>
              <NavWithManifest />
            </ErrorBoundary>
          );

          expect(screen.queryByTestId('structure-only-playback')).not.toBeInTheDocument();
          expect(screen.queryByTestId('structure-only-playback-notice')).not.toBeInTheDocument();
          expect(screen.queryByTestId('structure-only-playback-static-notice')).not.toBeInTheDocument();

          // Displays section items for the ToC
          const sections = screen.getAllByTestId('treeitem-section-button');
          expect(sections).toHaveLength(3);
          expect(sections[0]).toHaveTextContent('1.Lunchroom Manners11:00');
          expect(sections[1]).toHaveTextContent('2.Sample Audio Example33:05');
        });

        test('when structurePlayback turned ON for a playlist Manifest', () => {
          const NavWithPlayer = withPlayerProvider(StructuredNavigation, {
            initialState: {}, structurePlayback: { toggleOn: true },
          });
          const NavWithManifest = withManifestProvider(NavWithPlayer, {
            initialState: { ...manifestState(playlist) },
          });
          render(
            <ErrorBoundary>
              <NavWithManifest />
            </ErrorBoundary>
          );

          expect(screen.queryByTestId('structure-only-playback')).not.toBeInTheDocument();
          expect(screen.queryByTestId('structure-only-playback-notice')).not.toBeInTheDocument();
          expect(screen.queryByTestId('structure-only-playback-static-notice')).not.toBeInTheDocument();
        });
      });
    });

    describe('renders', () => {
      test('only the static notice when structurePlayback is turned ON in the background', () => {
        const NavWithPlayer = withPlayerProvider(StructuredNavigation, {
          initialState: {}, structurePlayback: true,
        });
        const NavWithManifest = withManifestProvider(NavWithPlayer, {
          initialState: { ...manifestState(manifest) },
        });
        render(
          <ErrorBoundary>
            <NavWithManifest />
          </ErrorBoundary>
        );

        expect(screen.queryByTestId('structure-only-playback')).not.toBeInTheDocument();
        expect(screen.queryByTestId('structure-only-playback-notice')).not.toBeInTheDocument();
        expect(screen.queryByTestId('structure-only-playback-static-notice')).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('Structure-only playback is turned on');
      });

      describe('both toggle and a dismissable notice', () => {
        describe('for a Manifest with structures with a first timespan starting from non-zero', () => {
          describe('with structurePlayback turned ON', () => {
            test('structurePlayback={{ toggleOn: true }} with default label', () => {
              const NavWithPlayerAndManifest = withManifestAndPlayerProvider(
                StructuredNavigation,
                {
                  initialManifestState: { ...manifestState(nonZeroFirstTimespan) },
                  initialPlayerState: {},
                  structurePlayback: { toggleOn: true },
                }
              );
              render(<ErrorBoundary><NavWithPlayerAndManifest /></ErrorBoundary>);

              expect(screen.queryByTestId('structure-only-playback')).toBeInTheDocument();
              expect(screen.queryByTestId('structure-only-playback-notice')).toBeInTheDocument();
              expect(screen.queryByTestId('structure-only-playback-static-notice')).not.toBeInTheDocument();
              // Shows the default label
              expect(screen.getByText('Play structure only')).toBeInTheDocument();
            });

            test('structurePlayback={{ toggleOn: true, label: "Auto-play structure" }} with a custom label', () => {
              const NavWithPlayerAndManifest = withManifestAndPlayerProvider(
                StructuredNavigation,
                {
                  initialManifestState: { ...manifestState(nonZeroFirstTimespan) },
                  initialPlayerState: {},
                  structurePlayback: { toggleOn: true, label: "Auto-play structure" },
                }
              );
              render(<ErrorBoundary><NavWithPlayerAndManifest /></ErrorBoundary>);

              expect(screen.queryByTestId('structure-only-playback')).toBeInTheDocument();
              expect(screen.queryByTestId('structure-only-playback-notice')).toBeInTheDocument();
              // Shows the custom label
              expect(screen.getByText('Auto-play structure')).toBeInTheDocument();
            });
          });
        });
      });

      describe('only the toggle', () => {
        describe('for a Manifest with a start property with structurePlayback turned ON as', () => {
          test('structurePlayback={{ toggleOn: true }} with default label', () => {
            const NavWithPlayerAndManifest = withManifestAndPlayerProvider(
              StructuredNavigation,
              {
                initialManifestState: { ...manifestState(manifest) },
                initialPlayerState: {},
                structurePlayback: { toggleOn: true },
              }
            );
            render(<ErrorBoundary><NavWithPlayerAndManifest /></ErrorBoundary>);

            expect(screen.queryByTestId('structure-only-playback')).toBeInTheDocument();
            expect(screen.queryByTestId('structure-only-playback-notice')).not.toBeInTheDocument();
            expect(screen.queryByTestId('structure-only-playback-static-notice')).not.toBeInTheDocument();
            // Shows the default label
            expect(screen.getByText('Play structure only')).toBeInTheDocument();
          });

          test('structurePlayback={{ toggleOn: true, label: "Auto-play structure" }} with a custom label', () => {
            const NavWithPlayerAndManifest = withManifestAndPlayerProvider(
              StructuredNavigation,
              {
                initialManifestState: { ...manifestState(manifest) },
                initialPlayerState: {},
                structurePlayback: { toggleOn: true, label: "Auto-play structure" },
              }
            );
            render(<ErrorBoundary><NavWithPlayerAndManifest /></ErrorBoundary>);

            expect(screen.queryByTestId('structure-only-playback')).toBeInTheDocument();
            expect(screen.queryByTestId('structure-only-playback-notice')).not.toBeInTheDocument();
            expect(screen.queryByTestId('structure-only-playback-static-notice')).not.toBeInTheDocument();
            // Shows the custom label
            expect(screen.getByText('Auto-play structure')).toBeInTheDocument();
          });
        });

        describe('for a Manifest with structures with a first timespan starting from zero', () => {
          describe('with structurePlayback turned ON as', () => {
            test('structurePlayback={{ toggleOn: true }} with default label', () => {
              const NavWithPlayerAndManifest = withManifestAndPlayerProvider(
                StructuredNavigation,
                {
                  initialManifestState: { ...manifestState(singleCanvasManifest) },
                  initialPlayerState: {},
                  structurePlayback: { toggleOn: true },
                }
              );
              render(<ErrorBoundary><NavWithPlayerAndManifest /></ErrorBoundary>);

              expect(screen.queryByTestId('structure-only-playback')).toBeInTheDocument();
              expect(screen.queryByTestId('structure-only-playback-notice')).not.toBeInTheDocument();
              expect(screen.queryByTestId('structure-only-playback-static-notice')).not.toBeInTheDocument();
              // Shows the default label
              expect(screen.getByText('Play structure only')).toBeInTheDocument();
            });

            test('structurePlayback={{ toggleOn: true, label: "Auto-play structure" }} with a custom label', () => {
              const NavWithPlayerAndManifest = withManifestAndPlayerProvider(
                StructuredNavigation,
                {
                  initialManifestState: { ...manifestState(singleCanvasManifest) },
                  initialPlayerState: {},
                  structurePlayback: { toggleOn: true, label: "Auto-play structure" },
                }
              );
              render(<ErrorBoundary><NavWithPlayerAndManifest /></ErrorBoundary>);

              expect(screen.queryByTestId('structure-only-playback')).toBeInTheDocument();
              expect(screen.queryByTestId('structure-only-playback-notice')).not.toBeInTheDocument();
              expect(screen.queryByTestId('structure-only-playback-static-notice')).not.toBeInTheDocument();
              // Shows the custom label
              expect(screen.getByText('Auto-play structure')).toBeInTheDocument();
            });
          });
        });
      });
    });
  });

  test('with structures without sequence Ranges doesn\'t render sequence section', () => {
    const NavWithInvalidFragment = withManifestAndPlayerProvider(
      StructuredNavigation,
      {
        initialManifestState: { ...manifestState(manifest) },
        initialPlayerState: {},
      }
    );
    render(
      <ErrorBoundary>
        <NavWithInvalidFragment />
      </ErrorBoundary>
    );

    expect(screen.queryByTestId('structured-nav-order')).not.toBeInTheDocument();
  });

  describe('with structures with only sequence Ranges', () => {
    beforeEach(() => {
      const sequences = {
        items: [
          {
            id: 'https://example.com/alternate-sequence-audio/range/s1',
            label: 'Physical sequence', canvasOrder: [1, 0], isManifestOrder: false
          },
          {
            id: 'https://example.com/alternate-sequence-audio/range/s2',
            label: 'Author-intended sequence', canvasOrder: [0, 1], isManifestOrder: false
          },
          { id: 'manifest-order', label: 'Manifest order', canvasOrder: [0, 1], isManifestOrder: true }
        ],
        activeIndex: 0
      };
      const NavWithInvalidFragment = withManifestAndPlayerProvider(
        StructuredNavigation,
        {
          initialManifestState: { ...manifestState(audioSequenceRange), sequences },
          initialPlayerState: {},
          props: { showAllSectionsButton: true }
        }
      );
      render(
        <ErrorBoundary>
          <NavWithInvalidFragment />
        </ErrorBoundary>
      );
    });

    test('renders the sequence section with the first sequence Range', () => {
      expect(screen.queryByTestId('structured-nav-order')).toBeInTheDocument();
      expect(screen.getByTestId('structured-nav-order')).toHaveTextContent('Playing in the order of Physical sequence');
      expect(screen.getByTestId('structured-nav')).toHaveTextContent('Physical sequence');
    });

    test('renders a section item for each Canvas in sequence', () => {
      expect(screen.queryAllByTestId('treeitem-section')).toHaveLength(3);

      const sections = screen.getAllByTestId('treeitem-section');
      expect(sections[0]).toHaveTextContent('Physical sequence02:01:18');
      expect(sections[1]).toHaveTextContent('1.Atto Secondo55:07');
      expect(sections[2]).toHaveTextContent('2.Atto Primo01:06:11');
    });

    test('doesn\'t render section text and collapse section button', () => {
      expect(screen.queryByTestId('structured-nav-sections')).not.toBeInTheDocument();
      expect(screen.queryByTestId('collapse-expand-all-btn')).not.toBeInTheDocument();
    });
  });

  describe('with structures with both sequence Ranges and Range without behavior', () => {
    const renderWithCanvas = (canvasIndex, activeIndex) => {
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
        activeIndex
      };
      const props = { showAllSectionsButton: true };
      const NavWithInvalidFragment = withManifestAndPlayerProvider(
        StructuredNavigation,
        {
          initialManifestState: { ...manifestState(sequenceRangeManifest, canvasIndex), sequences },
          initialPlayerState: {},
          ...props,
        }
      );
      render(
        <ErrorBoundary>
          <NavWithInvalidFragment />
        </ErrorBoundary>
      );
    };

    describe('renders the sequence section with the first sequence Range and,', () => {
      test('displays the selected order', () => {
        renderWithCanvas(1, 0);

        const orderSection = screen.getByTestId('structured-nav-order');

        expect(orderSection).toHaveTextContent('Playing in the order of');
        expect(orderSection).toHaveTextContent('Physical sequence');
        expect(orderSection).toHaveAttribute('aria-live', 'polite');
      });

      test('renders a section item for each Canvas in sequence', () => {
        renderWithCanvas(1, 0);

        expect(screen.queryByTestId('structured-nav-order')).toBeInTheDocument();
        expect(screen.getByTestId('structured-nav-order')).toHaveTextContent('Playing in the order of Physical sequence');
        expect(screen.getByTestId('structured-nav')).toHaveTextContent('Physical sequence');
        expect(screen.queryAllByTestId('treeitem-section')).toHaveLength(3);
        expect(screen.getAllByTestId('treeitem-section')[0]).toHaveTextContent('Physical sequence02:01:18');
        expect(screen.getAllByTestId('treeitem-section')[1]).toHaveTextContent('1.Atto Secondo55:07');

        expect(screen.getByTestId('structured-nav')).not.toHaveTextContent("Gaetano Donizetti, L'Elisir D'Amore");
      });

      test('highlights the first section item in the selected sequence order', () => {
        renderWithCanvas(1, 0);

        expect(screen.queryAllByTestId('treeitem-section')).toHaveLength(3);
        expect(screen.getAllByTestId('treeitem-section')[0]).toHaveTextContent('Physical sequence02:01:18');
        expect(screen.getAllByTestId('treeitem-section')[1]).toHaveClass('active');
        expect(screen.getAllByTestId('treeitem-section')[2]).not.toHaveClass('active');
      });

      test('doesn\'t render section text and collapse section button', () => {
        expect(screen.queryByTestId('structured-nav-sections')).not.toBeInTheDocument();
        expect(screen.queryByTestId('collapse-expand-all-btn')).not.toBeInTheDocument();
      });
    });

    describe('when manifest-order is selected', () => {
      test('renders nested Range without behavior', () => {
        renderWithCanvas(0, 2);

        // Displays 3 section style elements for root, and 2 Canvases in the Manifest
        expect(screen.queryAllByTestId('treeitem-section')).toHaveLength(3);
        expect(screen.getAllByTestId('treeitem-section')[0]).toHaveTextContent("Gaetano Donizetti, L'Elisir D'Amore02:01:18");
        expect(screen.getAllByTestId('treeitem-section')[1]).toHaveTextContent("1.Atto Primo01:06:11");
        expect(screen.getAllByTestId('treeitem-section')[2]).toHaveTextContent("2.Atto Secondo55:07");
        expect(screen.getByTestId('structured-nav')).not.toHaveTextContent('Physical sequence');
        expect(screen.getByTestId('structured-nav-order')).toHaveTextContent('Playing in the order of Manifest order');
      });

      test('highlights the section for the current Canvas', () => {
        renderWithCanvas(1, 2);

        expect(screen.getAllByTestId('treeitem-section')[1]).toHaveTextContent("1.Atto Primo01:06:11");
        expect(screen.getAllByTestId('treeitem-section')[1]).not.toHaveClass('active');
        expect(screen.getAllByTestId('treeitem-section')[2]).toHaveTextContent("2.Atto Secondo55:07");
        expect(screen.getAllByTestId('treeitem-section')[2]).toHaveClass('active');
      });

      test('renders section text and collapse section button', () => {
        renderWithCanvas(0, 2);

        expect(screen.queryByTestId('structured-nav-sections')).toBeInTheDocument();
        expect(screen.queryByTestId('collapse-expand-all-btn')).toBeInTheDocument();
      });
    });
  });
});
