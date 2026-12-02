/* Extracted verbatim from the reference ag-grid + theme stylesheets. */
export const DETAIL_CSS = String.raw`
:where(.ag-root-wrapper, .ag-popup, .ag-dnd-ghost, .ag-chart), :where(.ag-root-wrapper, .ag-popup, .ag-dnd-ghost, .ag-chart) :where([class^="ag-"]) {
  box-sizing: border-box;
  &::after, &::before { box-sizing: border-box; }
  &:where(div, span, label):focus-visible { box-shadow: inset var(--ag-focus-shadow); outline: none; }
}
:where(.ag-root-wrapper, .ag-popup, .ag-dnd-ghost, .ag-chart) :where([class^="ag-"]) ::-ms-clear { display: none; }
.ag-aria-description-container { border: 0px; z-index: 9999; clip: rect(1px, 1px, 1px, 1px); height: 1px; overflow: hidden; padding: 0px; position: absolute; white-space: nowrap; width: 1px; }
.ag-hidden { display: none !important; }
.ag-invisible { visibility: hidden !important; }
.ag-unselectable { user-select: none; }
.ag-selectable { user-select: text; }
.ag-tab-guard { display: block; height: 0px; position: absolute; width: 0px; }
:where(.ag-virtual-list-viewport) .ag-tab-guard { position: sticky; }
.ag-tab-guard-top { top: 1px; }
.ag-tab-guard-bottom { bottom: 1px; }
.ag-shake-left-to-right { animation-direction: alternate; animation-duration: 0.2s; animation-iteration-count: infinite; animation-name: ag-shake-left-to-right; }
@keyframes ag-shake-left-to-right { 
  0% { padding-left: 6px; padding-right: 2px; }
  100% { padding-left: 2px; padding-right: 6px; }
}
.ag-body-horizontal-scroll-viewport, .ag-body-vertical-scroll-viewport, .ag-body-viewport, .ag-center-cols-viewport, .ag-floating-bottom-viewport, .ag-floating-top-viewport, .ag-header-viewport, .ag-sticky-bottom-viewport, .ag-sticky-top-viewport, .ag-virtual-list-viewport { flex: 1 1 auto; height: 100%; min-width: 0px; overflow: hidden; position: relative; }
.ag-viewport { position: relative; }
.ag-spanning-container { position: absolute; top: 0px; z-index: 1; }
.ag-body-viewport, .ag-center-cols-viewport, .ag-floating-bottom-viewport, .ag-floating-top-viewport, .ag-header-viewport, .ag-sticky-bottom-viewport, .ag-sticky-top-viewport {
  overflow-x: auto; scrollbar-width: none !important;
  &::-webkit-scrollbar { display: none !important; }
}
.ag-body-viewport {
  display: flex; overflow-x: hidden;
  &:where(.ag-layout-normal) { overflow-y: auto; }
}
.ag-floating-bottom-container, .ag-floating-top-container, .ag-sticky-bottom-container, .ag-sticky-top-container { min-height: 1px; }
.ag-center-cols-viewport { min-height: 100%; width: 100%; }
.ag-body-horizontal-scroll-viewport { overflow-x: scroll; }
.ag-body-vertical-scroll-viewport { overflow-y: scroll; }
.ag-virtual-list-viewport { overflow: auto; width: 100%; }
.ag-body-container, .ag-body-horizontal-scroll-container, .ag-body-vertical-scroll-container, .ag-center-cols-container, .ag-floating-bottom-container, .ag-floating-bottom-full-width-container, .ag-floating-top-container, .ag-full-width-container, .ag-header-container, .ag-pinned-left-cols-container, .ag-pinned-right-cols-container, .ag-sticky-bottom-container, .ag-sticky-top-container, .ag-virtual-list-container { position: relative; }
.ag-floating-bottom-container, .ag-floating-top-container, .ag-header-container, .ag-pinned-left-floating-bottom, .ag-pinned-left-floating-top, .ag-pinned-right-floating-bottom, .ag-pinned-right-floating-top, .ag-sticky-bottom-container, .ag-sticky-top-container { height: 100%; white-space: nowrap; }
.ag-center-cols-container, .ag-pinned-right-cols-container { display: block; }
.ag-body-horizontal-scroll-container { height: 100%; }
.ag-body-vertical-scroll-container { width: 100%; }
.ag-floating-bottom-full-width-container, .ag-floating-top-full-width-container, .ag-full-width-container, .ag-sticky-bottom-full-width-container, .ag-sticky-top-full-width-container { pointer-events: none; position: absolute; top: 0px; }
:where(.ag-ltr) .ag-floating-bottom-full-width-container, :where(.ag-ltr) .ag-floating-top-full-width-container, :where(.ag-ltr) .ag-full-width-container, :where(.ag-ltr) .ag-sticky-bottom-full-width-container, :where(.ag-ltr) .ag-sticky-top-full-width-container { left: 0px; }
:where(.ag-rtl) .ag-floating-bottom-full-width-container, :where(.ag-rtl) .ag-floating-top-full-width-container, :where(.ag-rtl) .ag-full-width-container, :where(.ag-rtl) .ag-sticky-bottom-full-width-container, :where(.ag-rtl) .ag-sticky-top-full-width-container { right: 0px; }
.ag-full-width-container { width: 100%; }
.ag-floating-bottom-full-width-container, .ag-floating-top-full-width-container { display: inline-block; height: 100%; overflow: hidden; width: 100%; }
.ag-virtual-list-container { overflow: hidden; }
.ag-body { display: flex; flex: 1 1 auto; min-height: 0px; position: relative; flex-direction: row !important; }
.ag-body-horizontal-scroll, .ag-body-vertical-scroll {
  display: flex; min-height: 0px; min-width: 0px; position: relative;
  &:where(.ag-scrollbar-invisible) {
  bottom: 0px; position: absolute;
  &:where(.ag-apple-scrollbar) {
  opacity: 0; transition: opacity 0.4s; visibility: hidden;
  &:where(.ag-scrollbar-scrolling, .ag-scrollbar-active) { opacity: 1; visibility: visible; }
}
}
}
.ag-body-horizontal-scroll {
  width: 100%;
  &:where(.ag-scrollbar-invisible) { left: 0px; right: 0px; }
}
.ag-body-vertical-scroll {
  height: 100%;
  &:where(.ag-scrollbar-invisible) { top: 0px; z-index: 10; }
}
:where(.ag-ltr) .ag-body-vertical-scroll {
  &:where(.ag-scrollbar-invisible) { right: 0px; }
}
:where(.ag-rtl) .ag-body-vertical-scroll {
  &:where(.ag-scrollbar-invisible) { left: 0px; }
}
.ag-force-vertical-scroll { overflow-y: scroll !important; }
.ag-horizontal-left-spacer, .ag-horizontal-right-spacer {
  height: 100%; min-width: 0px; overflow-x: scroll;
  &:where(.ag-scroller-corner) { overflow-x: hidden; }
}
:where(.ag-row-animation) .ag-row {
  transition: transform 0.4s, top 0.4s, opacity 0.2s;
  &:where(.ag-after-created) { transition: transform 0.4s, top 0.4s, height 0.4s, opacity 0.2s; }
}
:where(.ag-row-no-animation) .ag-row { transition: none; }
.ag-row-loading { align-items: center; display: flex; }
.ag-row-position-absolute { position: absolute; }
.ag-row-position-relative { position: relative; }
.ag-full-width-row { overflow: hidden; pointer-events: all; }
.ag-row-inline-editing { z-index: 1; }
.ag-row-dragging { z-index: 2; }
.ag-stub-cell { align-items: center; display: flex; }
.ag-cell {
  display: inline-block; height: 100%; position: absolute; white-space: nowrap;
  &:focus-visible { box-shadow: none; }
}
.ag-cell-value { flex: 1 1 auto; }
.ag-cell-value, .ag-group-value { overflow: hidden; text-overflow: ellipsis; }
.ag-cell-wrap-text { white-space: normal; word-break: break-word; }
:where(.ag-cell) .ag-icon { display: inline-block; vertical-align: middle; }
.ag-floating-top { border-bottom: var(--ag-pinned-row-border); }
.ag-floating-bottom, .ag-floating-top { display: flex; overflow: hidden; position: relative; white-space: nowrap; width: 100%; }
.ag-floating-bottom { border-top: var(--ag-pinned-row-border); }
.ag-sticky-bottom, .ag-sticky-top { background-color: var(--ag-background-color); display: flex; height: 0px; overflow: hidden; position: absolute; width: 100%; z-index: 1; }
.ag-opacity-zero { opacity: 0 !important; }
.ag-cell-label-container { align-items: center; display: flex; flex-direction: row-reverse; height: 100%; justify-content: space-between; width: 100%; }
:where(.ag-right-aligned-header) {
  & .ag-cell-label-container { flex-direction: row; }
  & .ag-header-cell-text { text-align: end; }
}
.ag-column-group-icons {
  display: block;
  & > * { cursor: pointer; }
}
:where(.ag-ltr) {
  direction: ltr;
  & .ag-body, & .ag-body-horizontal-scroll, & .ag-body-viewport, & .ag-floating-bottom, & .ag-floating-top, & .ag-header, & .ag-sticky-bottom, & .ag-sticky-top { flex-direction: row; }
}
:where(.ag-rtl) {
  direction: rtl; text-align: right;
  & .ag-body, & .ag-body-horizontal-scroll, & .ag-body-viewport, & .ag-floating-bottom, & .ag-floating-top, & .ag-header, & .ag-sticky-bottom, & .ag-sticky-top { flex-direction: row-reverse; }
  & .ag-icon-contracted, & .ag-icon-expanded, & .ag-icon-tree-closed { display: block; }
}
:where(.ag-rtl) {
  & .ag-icon-contracted, & .ag-icon-expanded, & .ag-icon-tree-closed { transform: rotate(180deg); }
}
:where(.ag-rtl) {
  & .ag-icon-contracted, & .ag-icon-expanded, & .ag-icon-tree-closed { transform: rotate(-180deg); }
}
.ag-measurement-container { height: 0px; overflow: hidden; visibility: hidden; width: 0px; }
.ag-measurement-element-border {
  display: inline-block;
  &::before { border-left: var(--ag-internal-measurement-border); content: ""; display: block; }
}
.ag-group { position: relative; width: 100%; }
.ag-group-title-bar { align-items: center; display: flex; padding: var(--ag-spacing); }
.ag-group-title { display: inline; min-width: 0px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
:where(.ag-group-title-bar) .ag-group-title { cursor: default; }
.ag-group-toolbar { align-items: center; display: flex; padding: var(--ag-spacing); }
.ag-group-container { display: flex; }
.ag-disabled .ag-group-container { pointer-events: none; }
.ag-disabled-group-container, .ag-disabled-group-title-bar { opacity: 0.5; }
.ag-group-container-horizontal { flex-flow: wrap; }
.ag-group-container-vertical { flex-direction: column; }
.ag-group-title-bar-icon { cursor: pointer; flex: 0 0 auto; }
:where(.ag-ltr) .ag-group-title-bar-icon { margin-right: var(--ag-spacing); }
:where(.ag-rtl) .ag-group-title-bar-icon { margin-left: var(--ag-spacing); }
:where(.ag-group-item-alignment-stretch) .ag-group-item { align-items: stretch; }
:where(.ag-group-item-alignment-start) .ag-group-item { align-items: flex-start; }
:where(.ag-group-item-alignment-end) .ag-group-item { align-items: flex-end; }
.ag-popup-child {
  top: 0px; z-index: 5;
  &:where(:not(.ag-tooltip-custom)) { box-shadow: var(--ag-popup-shadow); }
}
.ag-popup-editor { position: absolute; user-select: none; }
.ag-large-text-input { display: block; }
:where(.ag-ltr) .ag-row:not(.ag-row-level-0) .ag-pivot-leaf-group { margin-left: var(--ag-row-group-indent-size); }
:where(.ag-rtl) .ag-row:not(.ag-row-level-0) .ag-pivot-leaf-group { margin-right: var(--ag-row-group-indent-size); }
:where(.ag-ltr) .ag-row-group-leaf-indent { margin-left: calc(var(--ag-cell-widget-spacing) + var(--ag-icon-size)); }
:where(.ag-rtl) .ag-row-group-leaf-indent { margin-right: calc(var(--ag-cell-widget-spacing) + var(--ag-icon-size)); }
.ag-value-change-delta { padding: 0px 2px; }
.ag-value-change-delta-up { color: var(--ag-value-change-delta-up-color); }
.ag-value-change-delta-down { color: var(--ag-value-change-delta-down-color); }
.ag-value-change-value { background-color: transparent; border-radius: 1px; padding-left: 1px; padding-right: 1px; transition: background-color 1s; }
.ag-value-change-value-highlight { background-color: var(--ag-value-change-value-highlight-background-color); transition: background-color 0.1s; }
.ag-cell-data-changed { background-color: var(--ag-value-change-value-highlight-background-color) !important; }
.ag-cell-data-changed-animation { background-color: transparent; }
.ag-cell-highlight { background-color: var(--ag-range-selection-highlight-color) !important; }
.ag-row, .ag-spanned-row { color: var(--ag-cell-text-color); font-family: var(--ag-cell-font-family); font-size: var(--ag-data-font-size); white-space: nowrap; --ag-internal-content-line-height: calc(min(var(--ag-row-height), var(--ag-line-height, 1000px)) - var(--ag-internal-row-border-width, 1px) - 2px); }
.ag-row { background-color: var(--ag-background-color); border-bottom: var(--ag-row-border); height: var(--ag-row-height); width: 100%; }
:where(.ag-body-vertical-content-no-gap > div > div > div, .ag-body-vertical-content-no-gap > div > div > div > div) > .ag-row-last { border-bottom-color: transparent; }
.ag-sticky-bottom { border-top: var(--ag-row-border); box-sizing: content-box !important; }
.ag-group-contracted, .ag-group-expanded { cursor: pointer; }
.ag-cell, .ag-full-width-row .ag-cell-wrapper.ag-row-group { border: 1px solid transparent; line-height: var(--ag-internal-content-line-height); -webkit-font-smoothing: subpixel-antialiased; }
:where(.ag-ltr) .ag-cell { border-right: var(--ag-column-border); }
:where(.ag-rtl) .ag-cell { border-left: var(--ag-column-border); }
.ag-spanned-cell-wrapper { background-color: var(--ag-background-color); position: absolute; }
.ag-spanned-cell-wrapper > .ag-spanned-cell { display: block; position: relative; }
:where(.ag-ltr) :where(.ag-body-horizontal-content-no-gap) .ag-column-last { border-right-color: transparent; }
:where(.ag-rtl) :where(.ag-body-horizontal-content-no-gap) .ag-column-last { border-left-color: transparent; }
.ag-cell-wrapper {
  align-items: center; display: flex;
  & > :where(:not(.ag-cell-value, .ag-group-value)) { align-items: center; display: flex; height: var(--ag-internal-content-line-height); }
  &:where(.ag-row-group) { align-items: flex-start; }
  :where(.ag-full-width-row) &:where(.ag-row-group) { align-items: center; height: 100%; }
}
:where(.ag-ltr) .ag-cell-wrapper { padding-left: calc(var(--ag-indentation-level)*var(--ag-row-group-indent-size)); }
:where(.ag-rtl) .ag-cell-wrapper { padding-right: calc(var(--ag-indentation-level)*var(--ag-row-group-indent-size)); }
:where(.ag-cell-wrap-text:not(.ag-cell-auto-height)) .ag-cell-wrapper {
  align-items: normal; height: 100%;
  & :where(.ag-cell-value) { height: 100%; }
}
:where(.ag-ltr) .ag-row > .ag-cell-wrapper.ag-row-group { padding-left: calc(var(--ag-cell-horizontal-padding) + var(--ag-row-group-indent-size)*var(--ag-indentation-level)); }
:where(.ag-rtl) .ag-row > .ag-cell-wrapper.ag-row-group { padding-right: calc(var(--ag-cell-horizontal-padding) + var(--ag-row-group-indent-size)*var(--ag-indentation-level)); }
.ag-cell-focus:not(.ag-cell-range-selected):focus-within, .ag-cell-range-single-cell, .ag-cell-range-single-cell.ag-cell-range-handle, .ag-context-menu-open .ag-cell-focus:not(.ag-cell-range-selected), .ag-context-menu-open .ag-full-width-row.ag-row-focus .ag-cell-wrapper.ag-row-group, .ag-full-width-row.ag-row-focus:focus .ag-cell-wrapper.ag-row-group { border-width: 1px; border-image: none; border-color: var(--ag-range-selection-border-color); border-style: var(--ag-range-selection-border-style); outline: initial; }
.ag-full-width-row.ag-row-focus:focus { box-shadow: none; }
:where(.ag-ltr) .ag-group-contracted, :where(.ag-ltr) .ag-group-expanded, :where(.ag-ltr) .ag-row-drag, :where(.ag-ltr) .ag-selection-checkbox { margin-right: var(--ag-cell-widget-spacing); }
:where(.ag-rtl) .ag-group-contracted, :where(.ag-rtl) .ag-group-expanded, :where(.ag-rtl) .ag-row-drag, :where(.ag-rtl) .ag-selection-checkbox { margin-left: var(--ag-cell-widget-spacing); }
:where(.ag-ltr) .ag-group-child-count { margin-left: 3px; }
:where(.ag-rtl) .ag-group-child-count { margin-right: 3px; }
.ag-row-highlight-above::after, .ag-row-highlight-below::after { background-color: var(--ag-range-selection-border-color); content: ""; height: 1px; position: absolute; width: calc(100% - 1px); }
:where(.ag-ltr) .ag-row-highlight-above::after, :where(.ag-ltr) .ag-row-highlight-below::after { left: 1px; }
:where(.ag-rtl) .ag-row-highlight-above::after, :where(.ag-rtl) .ag-row-highlight-below::after { right: 1px; }
.ag-row-highlight-above::after { top: 0px; }
.ag-row-highlight-below::after { bottom: 0px; }
.ag-row-odd { background-color: var(--ag-odd-row-background-color); }
.ag-row-selected::before { background-color: var(--ag-selected-row-background-color); content: ""; display: block; inset: 0px; pointer-events: none; position: absolute; }
.ag-row-hover.ag-full-width-row.ag-row-group::before, .ag-row-hover:not(.ag-full-width-row)::before { background-color: var(--ag-row-hover-color); content: ""; display: block; inset: 0px; pointer-events: none; position: absolute; }
.ag-row-hover.ag-row-selected::before { background-color: var(--ag-row-hover-color); background-image: linear-gradient(var(--ag-selected-row-background-color),var(--ag-selected-row-background-color)); }
.ag-row.ag-full-width-row.ag-row-group > * { position: relative; }
.ag-column-hover { background-color: var(--ag-column-hover-color); }
.ag-header-range-highlight { background-color: var(--ag-range-header-highlight-color); }
.ag-right-aligned-cell { font-variant-numeric: tabular-nums; }
:where(.ag-ltr) .ag-right-aligned-cell { text-align: right; }
:where(.ag-rtl) .ag-right-aligned-cell { text-align: left; }
.ag-right-aligned-cell .ag-cell-value, .ag-right-aligned-cell .ag-group-value { margin-left: auto; }
:where(.ag-ltr) .ag-cell:not(.ag-cell-inline-editing), :where(.ag-ltr) .ag-full-width-row .ag-cell-wrapper.ag-row-group { padding-left: calc(var(--ag-cell-horizontal-padding) - 1px + var(--ag-row-group-indent-size)*var(--ag-indentation-level)); padding-right: calc(var(--ag-cell-horizontal-padding) - 1px); }
:where(.ag-rtl) .ag-cell:not(.ag-cell-inline-editing), :where(.ag-rtl) .ag-full-width-row .ag-cell-wrapper.ag-row-group { padding-left: calc(var(--ag-cell-horizontal-padding) - 1px); padding-right: calc(var(--ag-cell-horizontal-padding) - 1px + var(--ag-row-group-indent-size)*var(--ag-indentation-level)); }
.ag-row > .ag-cell-wrapper { padding-left: calc(var(--ag-cell-horizontal-padding) - 1px); padding-right: calc(var(--ag-cell-horizontal-padding) - 1px); }
.ag-row-dragging { cursor: move; opacity: 0.5; }
.ag-details-row { background-color: var(--ag-background-color); padding: calc(var(--ag-spacing)*3.75); }
.ag-layout-auto-height, .ag-layout-print {
  & .ag-center-cols-container, & .ag-center-cols-viewport { min-height: 150px; }
}
.ag-overlay-loading-wrapper { background-color: var(--ag-modal-overlay-background-color); }
.ag-skeleton-container { align-content: center; height: 100%; width: 100%; }
.ag-skeleton-effect { animation: 1.5s ease-in-out 0.5s infinite normal none running ag-skeleton-loading; background-color: var(--ag-row-loading-skeleton-effect-color); border-radius: 0.25rem; height: 1em; width: 100%; }
:where(.ag-ltr) .ag-right-aligned-cell .ag-skeleton-effect { margin-left: auto; }
:where(.ag-rtl) .ag-right-aligned-cell .ag-skeleton-effect { margin-right: auto; }
@keyframes ag-skeleton-loading { 
  0% { opacity: 1; }
  50% { opacity: 0.4; }
  100% { opacity: 1; }
}
.ag-loading { align-items: center; display: flex; height: 100%; }
:where(.ag-ltr) .ag-loading { padding-left: var(--ag-cell-horizontal-padding); }
:where(.ag-rtl) .ag-loading { padding-right: var(--ag-cell-horizontal-padding); }
:where(.ag-ltr) .ag-loading-icon { padding-right: var(--ag-cell-widget-spacing); }
:where(.ag-rtl) .ag-loading-icon { padding-left: var(--ag-cell-widget-spacing); }
.ag-icon-loading { animation-duration: 1s; animation-iteration-count: infinite; animation-name: spin; animation-timing-function: linear; }
@keyframes spin { 
  0% { transform: rotate(0deg); }
  100% { transform: rotate(1turn); }
}
.ag-input-wrapper, .ag-picker-field-wrapper { align-items: center; display: flex; flex: 1 1 auto; line-height: normal; position: relative; }
.ag-input-field { align-items: center; display: flex; flex-direction: row; }
.ag-input-field-input:where(:not([type="checkbox"], [type="radio"])) { flex: 1 1 auto; min-width: 0px; width: 100%; }
.ag-header { background-color: var(--ag-header-background-color); border-bottom: var(--ag-header-row-border); color: var(--ag-header-text-color); display: flex; font-family: var(--ag-header-font-family); font-size: var(--ag-header-font-size); font-weight: var(--ag-header-font-weight); overflow: hidden; white-space: nowrap; width: 100%; }
.ag-header-row { height: var(--ag-header-height); position: absolute; }
.ag-floating-filter-button-button, .ag-header-cell-filter-button, .ag-header-cell-menu-button, .ag-header-expand-icon, .ag-panel-title-bar-button, :where(.ag-header-cell-sortable) .ag-header-cell-label { cursor: pointer; }
:where(.ag-ltr) .ag-header-expand-icon { margin-left: 4px; }
:where(.ag-rtl) .ag-header-expand-icon { margin-right: 4px; }
.ag-header-row:where(:not(:first-child)) {
  & :where(.ag-header-cell:not(.ag-header-span-height.ag-header-span-total, .ag-header-parent-hidden), .ag-header-group-cell.ag-header-group-cell-with-group) { border-top: var(--ag-header-row-border); }
}
.ag-header-row:where(:not(.ag-header-row-column-group)) { overflow: hidden; }
:where(.ag-header.ag-header-allow-overflow) .ag-header-row { overflow: visible; }
.ag-header-cell { display: inline-flex; overflow: hidden; }
.ag-header-group-cell { contain: paint; display: flex; }
.ag-header-cell, .ag-header-group-cell { align-items: center; gap: var(--ag-cell-widget-spacing); height: 100%; padding: 0 var(--ag-cell-horizontal-padding); position: absolute; }
@property --ag-internal-moving-color { syntax: "<color>"; inherits: false; initial-value: transparent; }
@property --ag-internal-hover-color { syntax: "<color>"; inherits: false; initial-value: transparent; }
.ag-header-cell:where(:not(.ag-floating-filter)), .ag-header-group-cell {
  &::before { background-image: linear-gradient(var(--ag-internal-hover-color),var(--ag-internal-hover-color)),linear-gradient(var(--ag-internal-moving-color),var(--ag-internal-moving-color)); content: ""; inset: 0px; position: absolute; --ag-internal-moving-color: transparent; --ag-internal-hover-color: transparent; transition: --ag-internal-moving-color var(--ag-header-cell-background-transition-duration),--ag-internal-hover-color var(--ag-header-cell-background-transition-duration); }
  &:where(:hover)::before { --ag-internal-hover-color: var(--ag-header-cell-hover-background-color); }
  &:where(.ag-header-cell-moving)::before { --ag-internal-moving-color: var(--ag-header-cell-moving-background-color); --ag-internal-hover-color: var(--ag-header-cell-hover-background-color); }
}
:where(.ag-header-cell:not(.ag-floating-filter) *, .ag-header-group-cell *) { position: relative; z-index: 1; }
.ag-header-cell-menu-button:where(:not(.ag-header-menu-always-show)) { opacity: 0; transition: opacity 0.2s; }
.ag-header-cell-filter-button, :where(.ag-header-cell.ag-header-active) .ag-header-cell-menu-button { opacity: 1; }
.ag-header-cell-label, .ag-header-group-cell-label { align-items: center; align-self: stretch; display: flex; flex: 1 1 auto; overflow: hidden; padding: 5px 0px; }
:where(.ag-ltr) .ag-sort-indicator-icon { padding-left: var(--ag-spacing); }
:where(.ag-rtl) .ag-sort-indicator-icon { padding-right: var(--ag-spacing); }
.ag-header-cell-label { text-overflow: ellipsis; }
.ag-header-group-cell-label.ag-sticky-label { flex: 0 0 auto; max-width: 100%; overflow: visible; position: sticky; }
:where(.ag-ltr) .ag-header-group-cell-label.ag-sticky-label { left: var(--ag-cell-horizontal-padding); }
:where(.ag-rtl) .ag-header-group-cell-label.ag-sticky-label { right: var(--ag-cell-horizontal-padding); }
.ag-header-cell-text, .ag-header-group-text { overflow: hidden; text-overflow: ellipsis; }
.ag-header-cell-text { word-break: break-word; }
.ag-header-cell-comp-wrapper { width: 100%; }
:where(.ag-header-group-cell) .ag-header-cell-comp-wrapper { display: flex; }
:where(.ag-header-cell:not(.ag-header-cell-auto-height)) .ag-header-cell-comp-wrapper { align-items: center; display: flex; height: 100%; }
.ag-header-cell-wrap-text .ag-header-cell-comp-wrapper { white-space: normal; }
.ag-header-cell-comp-wrapper-limited-height > * { overflow: hidden; }
:where(.ag-right-aligned-header) .ag-header-cell-label { flex-direction: row-reverse; }
:where(.ag-ltr) :where(.ag-header-cell:not(.ag-right-aligned-header)) {
  & .ag-header-label-icon, & .ag-header-menu-icon { margin-left: var(--ag-spacing); }
}
:where(.ag-rtl) :where(.ag-header-cell:not(.ag-right-aligned-header)) {
  & .ag-header-label-icon, & .ag-header-menu-icon { margin-right: var(--ag-spacing); }
}
:where(.ag-ltr) :where(.ag-header-cell.ag-right-aligned-header) {
  & .ag-header-label-icon, & .ag-header-menu-icon { margin-right: var(--ag-spacing); }
}
:where(.ag-rtl) :where(.ag-header-cell.ag-right-aligned-header) {
  & .ag-header-label-icon, & .ag-header-menu-icon { margin-left: var(--ag-spacing); }
}
.ag-header-cell::after, .ag-header-group-cell:where(:not(.ag-header-span-height.ag-header-group-cell-no-group))::after { content: ""; height: var(--ag-header-column-border-height); position: absolute; top: calc(50% - var(--ag-header-column-border-height)*.5); z-index: 1; }
:where(.ag-ltr) .ag-header-cell::after, :where(.ag-ltr) .ag-header-group-cell:where(:not(.ag-header-span-height.ag-header-group-cell-no-group))::after { border-right: var(--ag-header-column-border); right: 0px; }
:where(.ag-rtl) .ag-header-cell::after, :where(.ag-rtl) .ag-header-group-cell:where(:not(.ag-header-span-height.ag-header-group-cell-no-group))::after { border-left: var(--ag-header-column-border); left: 0px; }
.ag-header-highlight-after::after, .ag-header-highlight-before::after { background-color: var(--ag-accent-color); content: ""; height: 100%; position: absolute; width: 1px; }
:where(.ag-ltr) .ag-header-highlight-before::after { left: 0px; }
:where(.ag-rtl) .ag-header-highlight-before::after { right: 0px; }
:where(.ag-ltr) .ag-header-highlight-after::after {
  right: 0px;
  :where(.ag-pinned-left-header) & { right: 1px; }
}
:where(.ag-rtl) .ag-header-highlight-after::after {
  left: 0px;
  :where(.ag-pinned-left-header) & { left: 1px; }
}
.ag-header-cell-resize {
  align-items: center; cursor: ew-resize; display: flex; height: 100%; position: absolute; top: 0px; width: 8px; z-index: 2;
  &::after { background-color: var(--ag-header-column-resize-handle-color); content: ""; height: var(--ag-header-column-resize-handle-height); position: absolute; top: calc(50% - var(--ag-header-column-resize-handle-height)*.5); width: var(--ag-header-column-resize-handle-width); z-index: 1; }
}
:where(.ag-ltr) .ag-header-cell-resize {
  right: -3px;
  &::after { left: calc(50% - var(--ag-header-column-resize-handle-width)); }
}
:where(.ag-rtl) .ag-header-cell-resize {
  left: -3px;
  &::after { right: calc(50% - var(--ag-header-column-resize-handle-width)); }
}
:where(.ag-header-cell.ag-header-span-height) .ag-header-cell-resize::after { height: calc(100% - var(--ag-spacing)*4); top: calc(var(--ag-spacing)*2); }
.ag-header-group-cell-no-group:where(.ag-header-span-height) { display: none; }
.ag-sort-indicator-container { display: flex; gap: var(--ag-spacing); }
.ag-layout-print {
  &.ag-body { display: block; height: unset; }
  &.ag-root-wrapper { display: inline-block; }
  & .ag-body-horizontal-scroll, & .ag-body-vertical-scroll { display: none; }
  &.ag-force-vertical-scroll { overflow-y: visible !important; }
}
@media print {
  .ag-root-wrapper.ag-layout-print {
  display: table;
  & .ag-body-horizontal-scroll-viewport, & .ag-body-viewport, & .ag-center-cols-container, & .ag-center-cols-viewport, & .ag-root, & .ag-root-wrapper-body, & .ag-virtual-list-viewport { display: block !important; height: auto !important; overflow: hidden !important; }
  & .ag-cell, & .ag-row { break-inside: avoid; }
}
}
ag-grid, ag-grid-angular { display: block; }
.ag-chart, .ag-dnd-ghost, .ag-popup, .ag-root-wrapper { cursor: default; line-height: normal; white-space: normal; -webkit-font-smoothing: antialiased; background-color: var(--ag-background-color); color: var(--ag-text-color); color-scheme: var(--ag-browser-color-scheme); font-family: var(--ag-font-family); font-size: var(--ag-font-size); --ag-indentation-level: 0; }
.ag-root-wrapper {
  border: var(--ag-wrapper-border); border-radius: var(--ag-wrapper-border-radius); display: flex; flex-direction: column; overflow: hidden; position: relative;
  &.ag-layout-normal { height: 100%; }
}
.ag-root-wrapper-body {
  display: flex; flex-direction: row;
  &.ag-layout-normal { flex: 1 1 auto; height: 0px; min-height: 0px; }
}
.ag-root {
  display: flex; flex-direction: column; position: relative;
  &.ag-layout-auto-height, &.ag-layout-normal { flex: 1 1 auto; overflow: hidden; width: 0px; }
  &.ag-layout-normal { height: 100%; }
}
.ag-drag-handle { color: var(--ag-drag-handle-color); cursor: grab; }
.ag-list-item, .ag-virtual-list-item { height: var(--ag-list-item-height); }
.ag-virtual-list-item { position: absolute; width: 100%; }
.ag-select-list { background-color: var(--ag-picker-list-background-color); border: var(--ag-picker-list-border); border-radius: var(--ag-border-radius); box-shadow: var(--ag-dropdown-shadow); overflow: hidden auto; }
.ag-list-item {
  align-items: center; display: flex; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  &.ag-active-item { background-color: var(--ag-row-hover-color); }
}
.ag-select-list-item {
  cursor: default; user-select: none;
  & :where(span) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
}
:where(.ag-ltr) .ag-select-list-item { padding-left: calc(var(--ag-cell-horizontal-padding)/2); }
:where(.ag-rtl) .ag-select-list-item { padding-right: calc(var(--ag-cell-horizontal-padding)/2); }
.ag-list-item-hovered::after { background-color: var(--ag-accent-color); content: ""; height: 1px; left: 0px; position: absolute; right: 0px; }
.ag-item-highlight-top::after { top: 0px; }
.ag-item-highlight-bottom::after { bottom: 0px; }
:where(.ag-icon)::before { align-items: center; background-color: currentcolor; color: inherit; content: ""; display: flex; font-family: inherit; font-size: var(--ag-icon-size); font-style: normal; font-variant: normal; height: var(--ag-icon-size); justify-content: center; line-height: var(--ag-icon-size); mask-size: contain; text-transform: none; width: var(--ag-icon-size); }
.ag-icon { background-position: 50% center; background-repeat: no-repeat; background-size: contain; color: var(--ag-icon-color); display: block; height: var(--ag-icon-size); position: relative; user-select: none; width: var(--ag-icon-size); }
.ag-column-select-column-group-readonly, .ag-column-select-column-readonly, .ag-disabled, [disabled] {
  & .ag-icon { opacity: 0.5; }
  &.ag-icon-grip { opacity: 0.35; }
}
.ag-column-select-column-readonly {
  &.ag-icon-grip, & .ag-icon-grip { opacity: 0.35; }
}
.ag-chart-menu-icon, .ag-chart-settings-next, .ag-chart-settings-prev, .ag-column-group-icons, .ag-column-select-header-icon, .ag-filter-toolpanel-expand, .ag-floating-filter-button-button, .ag-group-title-bar-icon, .ag-header-cell-filter-button, .ag-header-cell-menu-button, .ag-header-expand-icon, .ag-panel-title-bar-button, .ag-panel-title-bar-button-icon, .ag-set-filter-group-icons, :where(.ag-group-contracted) .ag-icon, :where(.ag-group-expanded) .ag-icon {
  background-color: var(--ag-icon-button-background-color); border-radius: var(--ag-icon-button-border-radius); box-shadow: 0 0 0 var(--ag-icon-button-background-spread) var(--ag-icon-button-background-color); color: var(--ag-icon-button-color);
  &:hover { background-color: var(--ag-icon-button-hover-background-color); box-shadow: 0 0 0 var(--ag-icon-button-background-spread) var(--ag-icon-button-hover-background-color); color: var(--ag-icon-button-hover-color); }
}
.ag-filter-active {
  background-image: linear-gradient(var(--ag-icon-button-active-background-color),var(--ag-icon-button-active-background-color)); border-radius: 1px; outline: solid var(--ag-icon-button-background-spread) var(--ag-icon-button-active-background-color); position: relative;
  &::after { background-color: var(--ag-accent-color); border-radius: 50%; content: ""; height: 6px; position: absolute; top: -1px; width: 6px; }
  & :where(.ag-icon-filter) { clip-path: path("M 8 0 C 8 4.415 11.585 8 16 8 L 16 16 L 0 16 L 0 0 L 8 0 Z"); color: var(--ag-icon-button-active-color); }
}
:where(.ag-ltr) .ag-filter-active {
  &::after { right: -1px; }
}
:where(.ag-rtl) .ag-filter-active {
  &::after { left: -1px; }
}
.ag-menu { background-color: var(--ag-menu-background-color); border: var(--ag-menu-border); border-radius: var(--ag-border-radius); box-shadow: var(--ag-menu-shadow); color: var(--ag-menu-text-color); max-height: 100%; overflow-y: auto; }
.ag-menu, .ag-resizer { position: absolute; user-select: none; }
.ag-resizer { pointer-events: none; z-index: 1; }
:where(.ag-resizer) {
  &.ag-resizer-topLeft { cursor: nwse-resize; height: 5px; left: 0px; top: 0px; width: 5px; }
  &.ag-resizer-top { cursor: ns-resize; height: 5px; left: 5px; right: 5px; top: 0px; }
  &.ag-resizer-topRight { cursor: nesw-resize; height: 5px; right: 0px; top: 0px; width: 5px; }
  &.ag-resizer-right { bottom: 5px; cursor: ew-resize; right: 0px; top: 5px; width: 5px; }
  &.ag-resizer-bottomRight { bottom: 0px; cursor: nwse-resize; height: 5px; right: 0px; width: 5px; }
  &.ag-resizer-bottom { bottom: 0px; cursor: ns-resize; height: 5px; left: 5px; right: 5px; }
  &.ag-resizer-bottomLeft { bottom: 0px; cursor: nesw-resize; height: 5px; left: 0px; width: 5px; }
  &.ag-resizer-left { bottom: 5px; cursor: ew-resize; left: 0px; top: 5px; width: 5px; }
}
:where(.ag-ltr) :where(.ag-column-moving) {
  & .ag-cell, & .ag-header-cell, & .ag-spanned-cell-wrapper { transition: left 0.2s; }
  & .ag-header-group-cell { transition: left 0.2s, width 0.2s; }
}
:where(.ag-rtl) :where(.ag-column-moving) {
  & .ag-cell, & .ag-header-cell, & .ag-spanned-cell-wrapper { transition: right 0.2s; }
  & .ag-header-group-cell { transition: right 0.2s, width 0.2s; }
}
.ag-cell-inline-editing {
  border-radius: var(--ag-border-radius); box-shadow: var(--ag-cell-editing-shadow); padding: 0px; z-index: 1; border: var(--ag-cell-editing-border) !important;
  & .ag-cell-edit-wrapper, & .ag-cell-editor, & .ag-cell-wrapper, & :where(.ag-cell-editor) .ag-input-field-input, & :where(.ag-cell-editor) .ag-wrapper { height: 100%; line-height: normal; width: 100%; }
}
:where(.ag-popup-editor) .ag-large-text { background-color: var(--ag-background-color); border-radius: var(--ag-border-radius); box-shadow: var(--ag-dropdown-shadow); padding: 0px; }
.ag-large-text-input { height: auto; padding: var(--ag-cell-horizontal-padding); }
:where(.ag-rtl .ag-large-text-input) textarea { resize: none; }
:where(.ag-ltr) .ag-checkbox-edit { padding-left: var(--ag-cell-horizontal-padding); }
:where(.ag-rtl) .ag-checkbox-edit { padding-right: var(--ag-cell-horizontal-padding); }
.ag-set-filter { --ag-indentation-level: 0; }
.ag-set-filter-item { align-items: center; display: flex; height: 100%; }
:where(.ag-ltr) .ag-set-filter-item { padding-left: calc(var(--ag-widget-container-horizontal-padding) + var(--ag-indentation-level)*var(--ag-set-filter-indent-size)); }
:where(.ag-rtl) .ag-set-filter-item { padding-right: calc(var(--ag-widget-container-horizontal-padding) + var(--ag-indentation-level)*var(--ag-set-filter-indent-size)); }
.ag-set-filter-item-checkbox { display: flex; height: 100%; width: 100%; }
.ag-set-filter-group-icons {
  display: block;
  & > * { cursor: pointer; }
}
:where(.ag-ltr) .ag-set-filter-group-icons { margin-right: var(--ag-widget-container-horizontal-padding); }
:where(.ag-rtl) .ag-set-filter-group-icons { margin-left: var(--ag-widget-container-horizontal-padding); }
.ag-filter-body-wrapper { display: flex; flex-direction: column; }
:where(.ag-menu:not(.ag-tabs) .ag-filter) .ag-filter-body-wrapper, :where(.ag-menu:not(.ag-tabs) .ag-filter) > :not(.ag-filter-wrapper) { min-width: 180px; }
.ag-filter-filter { flex: 1 1 0px; }
.ag-filter-condition { display: flex; justify-content: center; }
.ag-floating-filter-body { display: flex; flex: 1 1 auto; height: 100%; position: relative; }
.ag-floating-filter-full-body { align-items: center; display: flex; flex: 1 1 auto; height: 100%; overflow: hidden; width: 100%; }
:where(.ag-floating-filter-full-body) > div { flex: 1 1 auto; }
.ag-floating-filter-input {
  align-items: center; display: flex; width: 100%;
  & > * { flex: 1 1 auto; }
  & :where(.ag-input-field-input[type="date"]) { width: 1px; }
}
.ag-floating-filter-button { display: flex; flex: 0 0 auto; }
.ag-date-floating-filter-wrapper { display: flex; }
.ag-set-floating-filter-input [disabled] { pointer-events: none; }
.ag-floating-filter-button-button { appearance: none; border-width: medium; border-style: none; border-color: currentcolor; border-image: none; height: var(--ag-icon-size); width: var(--ag-icon-size); }
.ag-filter-loading {
  align-items: unset; background-color: var(--ag-chrome-background-color); height: 100%; padding: var(--ag-widget-container-vertical-padding) var(--ag-widget-container-horizontal-padding); position: absolute; width: 100%; z-index: 1;
  :where(.ag-menu) & { background-color: var(--ag-menu-background-color); }
}
.ag-filter-separator { border-top: 1px solid var(--menu-separator-color); }
:where(.ag-filter-select) .ag-picker-field-wrapper { width: 0px; }
.ag-filter-condition-operator { height: 17px; }
:where(.ag-ltr) .ag-filter-condition-operator-or { margin-left: calc(var(--ag-spacing)*2); }
:where(.ag-rtl) .ag-filter-condition-operator-or { margin-right: calc(var(--ag-spacing)*2); }
.ag-set-filter-select-all { padding-top: var(--ag-widget-container-vertical-padding); }
.ag-filter-no-matches, .ag-set-filter-list { height: calc(var(--ag-list-item-height)*6); }
.ag-filter-no-matches { padding: var(--ag-widget-container-vertical-padding) var(--ag-widget-container-horizontal-padding); }
.ag-set-filter-tree-list { height: calc(var(--ag-list-item-height)*10); }
.ag-set-filter-filter { margin-left: var(--ag-widget-container-horizontal-padding); margin-right: var(--ag-widget-container-horizontal-padding); margin-top: var(--ag-widget-container-vertical-padding); }
.ag-filter-to { margin-top: var(--ag-widget-vertical-spacing); }
.ag-mini-filter { margin: var(--ag-widget-container-vertical-padding) var(--ag-widget-container-horizontal-padding); }
:where(.ag-ltr) .ag-set-filter-add-group-indent { margin-left: calc(var(--ag-icon-size) + var(--ag-widget-container-horizontal-padding)); }
:where(.ag-rtl) .ag-set-filter-add-group-indent { margin-right: calc(var(--ag-icon-size) + var(--ag-widget-container-horizontal-padding)); }
:where(.ag-filter-menu) .ag-set-filter-list { min-width: 200px; }
.ag-filter-virtual-list-item:focus-visible { box-shadow: inset var(--ag-focus-shadow); }
.ag-filter-apply-panel { display: flex; justify-content: flex-end; overflow: hidden; padding: var(--ag-widget-vertical-spacing) var(--ag-widget-container-horizontal-padding) var(--ag-widget-container-vertical-padding); }
.ag-filter-apply-panel-button { line-height: 1.5; }
:where(.ag-ltr) .ag-filter-apply-panel-button { margin-left: calc(var(--ag-spacing)*2); }
:where(.ag-rtl) .ag-filter-apply-panel-button { margin-right: calc(var(--ag-spacing)*2); }
.ag-simple-filter-body-wrapper {
  display: flex; flex-direction: column; min-height: calc(var(--ag-list-item-height) + var(--ag-widget-container-vertical-padding) + var(--ag-widget-vertical-spacing)); overflow-y: auto; padding-top: ; padding-right: ; padding-left: ; padding-bottom: calc(var(--ag-widget-container-vertical-padding) - var(--ag-widget-vertical-spacing));
  & > * { margin-bottom: var(--ag-widget-vertical-spacing); }
  & :where(.ag-resizer-wrapper) { margin: 0px; }
}
.ag-multi-filter-menu-item { margin: var(--ag-spacing) 0; }
.ag-multi-filter-group-title-bar { background-color: transparent; color: var(--ag-header-text-color); font-weight: 500; padding: calc(var(--ag-spacing)*1.5) var(--ag-spacing); }
.ag-group-filter-field-select-wrapper { display: flex; flex-direction: column; gap: var(--ag-widget-vertical-spacing); padding: var(--ag-widget-container-vertical-padding) var(--ag-widget-container-horizontal-padding); }
.ag-pinned-left-floating-bottom, .ag-pinned-left-floating-top, .ag-pinned-right-floating-bottom, .ag-pinned-right-floating-top { min-width: 0px; overflow: hidden; position: relative; }
.ag-pinned-left-sticky-top, .ag-pinned-right-sticky-top { height: 100%; overflow: hidden; position: relative; }
.ag-sticky-bottom-full-width-container, .ag-sticky-top-full-width-container { height: 100%; overflow: hidden; width: 100%; }
.ag-pinned-left-header, .ag-pinned-right-header { display: inline-block; height: 100%; overflow: hidden; position: relative; }
.ag-body-horizontal-scroll:not(.ag-scrollbar-invisible) {
  & .ag-horizontal-left-spacer:not(.ag-scroller-corner) { border-right: var(--ag-pinned-column-border); }
  & .ag-horizontal-right-spacer:not(.ag-scroller-corner) { border-left: var(--ag-pinned-column-border); }
}
.ag-pinned-right-header { border-left: var(--ag-pinned-column-border); }
.ag-pinned-left-header { border-right: var(--ag-pinned-column-border); }
.ag-cell.ag-cell-first-right-pinned:not(.ag-cell-range-left, .ag-cell-range-single-cell, .ag-cell-focus:not(.ag-cell-range-selected):focus-within) { border-left: var(--ag-pinned-column-border); }
.ag-cell.ag-cell-last-left-pinned:not(.ag-cell-range-right, .ag-cell-range-single-cell, .ag-cell-focus:not(.ag-cell-range-selected):focus-within) { border-right: var(--ag-pinned-column-border); }
.ag-pinned-left-header .ag-header-cell-resize::after { left: calc(50% - var(--ag-header-column-resize-handle-width)); }
.ag-pinned-right-header .ag-header-cell-resize::after { left: 50%; }
.ag-pinned-left-header .ag-header-cell-resize { right: -3px; }
.ag-pinned-right-header .ag-header-cell-resize { left: -3px; }
.ag-tooltip { background-color: var(--ag-tooltip-background-color); border: var(--ag-tooltip-border); border-radius: var(--ag-border-radius); color: var(--ag-tooltip-text-color); padding: var(--ag-widget-container-vertical-padding) var(--ag-widget-container-horizontal-padding); white-space: normal; }
.ag-tooltip, .ag-tooltip-custom { position: absolute; z-index: 99999; }
.ag-tooltip-custom:where(:not(.ag-tooltip-interactive)), .ag-tooltip:where(:not(.ag-tooltip-interactive)) { pointer-events: none; }
.ag-tooltip-animate {
  transition: opacity 1s;
  &:where(.ag-tooltip-hiding) { opacity: 0; }
}
.ag-overlay { inset: 0px; pointer-events: none; position: absolute; z-index: 2; }
.ag-overlay-panel, .ag-overlay-wrapper { display: flex; height: 100%; width: 100%; }
.ag-overlay-wrapper { align-items: center; flex: 0 0 auto; justify-content: center; text-align: center; }
.ag-overlay-loading-wrapper { pointer-events: all; }
.ag-overlay-loading-center { background: var(--ag-background-color); border: 1px solid var(--ag-border-color); border-radius: var(--ag-border-radius); box-shadow: var(--ag-popup-shadow); padding: var(--ag-spacing); }
.ag-label { white-space: nowrap; }
:where(.ag-ltr) .ag-label { margin-right: var(--ag-spacing); }
:where(.ag-rtl) .ag-label { margin-left: var(--ag-spacing); }
:where(.ag-label-align-right) .ag-label { order: 1; }
:where(.ag-ltr) :where(.ag-label-align-right) .ag-label { margin-left: var(--ag-spacing); }
:where(.ag-rtl) :where(.ag-label-align-right) .ag-label { margin-right: var(--ag-spacing); }
.ag-label-align-right > * { flex: 0 0 auto; }
.ag-label-align-top {
  align-items: flex-start; flex-direction: column;
  & > * { align-self: stretch; }
}
.ag-label-ellipsis { flex: 1 1 0%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
:where(.ag-label-align-top) .ag-label { margin-bottom: calc(var(--ag-spacing)*.5); }
.ag-paging-panel { align-items: center; border-top: var(--ag-footer-row-border); display: flex; gap: calc(var(--ag-spacing)*4); height: max(var(--ag-row-height),22px); justify-content: flex-end; padding: 0 var(--ag-cell-horizontal-padding); }
:where(.ag-paging-page-size) .ag-wrapper { min-width: 50px; }
.ag-paging-page-summary-panel {
  align-items: center; display: flex; gap: var(--ag-cell-widget-spacing);
  .ag-disabled & { pointer-events: none; }
}
.ag-paging-button {
  cursor: pointer; position: relative;
  &.ag-disabled { cursor: default; opacity: 0.5; }
}
.ag-paging-number, .ag-paging-row-summary-panel-number { font-weight: 500; }
.ag-picker-field-display { flex: 1 1 auto; }
.ag-picker-field { align-items: center; display: flex; }
.ag-picker-field-icon { border: 0px; cursor: pointer; display: flex; margin: 0px; padding: 0px; }
.ag-picker-field-wrapper {
  background-color: var(--ag-picker-button-background-color); border: var(--ag-picker-button-border); border-radius: 5px; min-height: max(var(--ag-list-item-height),calc(var(--ag-spacing)*4)); overflow: hidden;
  &:disabled { opacity: 0.5; }
  &.ag-picker-has-focus, &:focus-within { background-color: var(--ag-picker-button-focus-background-color); border: var(--ag-picker-button-focus-border); box-shadow: var(--ag-focus-shadow); }
}
.ag-select {
  align-items: center; display: flex;
  &.ag-disabled { opacity: 0.5; }
}
:where(.ag-select) {
  & .ag-picker-field-wrapper { cursor: default; }
  &.ag-disabled .ag-picker-field-wrapper:focus { box-shadow: none; }
  &:not(.ag-cell-editor, .ag-label-align-top) { min-height: var(--ag-list-item-height); }
  & .ag-picker-field-display { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  & .ag-picker-field-icon { align-items: center; display: flex; }
}
:where(.ag-ltr) :where(.ag-select) {
  & .ag-picker-field-wrapper { padding-left: calc(var(--ag-cell-horizontal-padding)/2); padding-right: var(--ag-spacing); }
}
:where(.ag-rtl) :where(.ag-select) {
  & .ag-picker-field-wrapper { padding-left: var(--ag-spacing); padding-right: calc(var(--ag-cell-horizontal-padding)/2); }
}
:where(.ag-theme-buttonStyle-1) {
  & :where(.ag-button) {
  background: none; border-width: medium; border-style: none; border-color: currentcolor; border-image: none; color: inherit; cursor: pointer; font-family: inherit; font-size: inherit; font-weight: inherit; letter-spacing: inherit; line-height: inherit; margin: 0px; padding: 0px; text-indent: inherit; text-shadow: inherit; text-transform: inherit; word-spacing: inherit;
  &:disabled { cursor: default; }
  &:focus-visible { box-shadow: var(--ag-focus-shadow); outline: none; }
}
  & .ag-standard-button {
  appearance: none; background-color: var(--ag-button-background-color); border: var(--ag-button-border); border-radius: var(--ag-button-border-radius); color: var(--ag-button-text-color); cursor: pointer; font-weight: var(--ag-button-font-weight); padding: var(--ag-button-vertical-padding) var(--ag-button-horizontal-padding);
  &:hover { background-color: var(--ag-button-hover-background-color); border: var(--ag-button-hover-border); color: var(--ag-button-hover-text-color); }
  &:active { background-color: var(--ag-button-active-background-color); border: var(--ag-button-active-border); color: var(--ag-button-active-text-color); }
  &:disabled { background-color: var(--ag-button-disabled-background-color); border: var(--ag-button-disabled-border); color: var(--ag-button-disabled-text-color); }
}
}
:where(.ag-theme-columnDropStyle-2) {
  & .ag-column-drop-vertical-empty-message { align-items: center; border-width: 1px; border-style: dashed; border-image: none; border-color: var(--ag-border-color); display: flex; inset: 0px; justify-content: center; margin: calc(var(--ag-spacing)*1.5) calc(var(--ag-spacing)*2); overflow: hidden; padding: calc(var(--ag-spacing)*2); position: absolute; }
}
:where(.ag-theme-checkboxStyle-3) {
  & .ag-checkbox-input-wrapper, & .ag-radio-button-input-wrapper {
  background-color: var(--ag-checkbox-unchecked-background-color); border: solid var(--ag-checkbox-border-width) var(--ag-checkbox-unchecked-border-color); flex: 0 0 auto; height: var(--ag-icon-size); position: relative; width: var(--ag-icon-size);
  & :where(input) { appearance: none; cursor: pointer; display: block; height: var(--ag-icon-size); margin: 0px; opacity: 0; width: var(--ag-icon-size); }
  &::after { content: ""; display: block; inset: 0px; mask-position: center center; mask-repeat: no-repeat; pointer-events: none; position: absolute; }
  &:where(.ag-checked) {
  background-color: var(--ag-checkbox-checked-background-color); border-color: var(--ag-checkbox-checked-border-color);
  &::after { background-color: var(--ag-checkbox-checked-shape-color); }
}
  &:where(:focus-within, :active) { box-shadow: var(--ag-focus-shadow); }
  &:where(.ag-disabled) { filter: grayscale(); opacity: 0.5; }
}
  & .ag-checkbox-input-wrapper {
  border-radius: var(--ag-checkbox-border-radius);
  &:where(.ag-checked)::after { mask-image: var(--ag-checkbox-checked-shape-image); }
  &:where(.ag-indeterminate) {
  background-color: var(--ag-checkbox-indeterminate-background-color); border-color: var(--ag-checkbox-indeterminate-border-color);
  &::after { background-color: var(--ag-checkbox-indeterminate-shape-color); mask-image: var(--ag-checkbox-indeterminate-shape-image); }
}
}
  & .ag-radio-button-input-wrapper {
  border-radius: 100%;
  &:where(.ag-checked)::after { mask-image: var(--ag-radio-checked-shape-image); }
}
}
:where(.ag-theme-iconSet-4) {
  & .ag-icon-aggregation::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M18%207V4H6l6%208-6%208h12v-3%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-arrows::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpolyline%20points%3D%225%209%202%2012%205%2015%22%2F%3E%3Cpolyline%20points%3D%229%205%2012%202%2015%205%22%2F%3E%3Cpolyline%20points%3D%2215%2019%2012%2022%209%2019%22%2F%3E%3Cpolyline%20points%3D%2219%209%2022%2012%2019%2015%22%2F%3E%3Cline%20x1%3D%222%22%20x2%3D%2222%22%20y1%3D%2212%22%20y2%3D%2212%22%2F%3E%3Cline%20x1%3D%2212%22%20x2%3D%2212%22%20y1%3D%222%22%20y2%3D%2222%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-asc::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22m5%2012%207-7%207%207%22%2F%3E%3Cpath%20d%3D%22M12%2019V5%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-cancel::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22m18%206-12%2012%22%2F%3E%3Cpath%20d%3D%22m6%206%2012%2012%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-chart::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cline%20x1%3D%2218%22%20x2%3D%2218%22%20y1%3D%2220%22%20y2%3D%2210%22%2F%3E%3Cline%20x1%3D%2212%22%20x2%3D%2212%22%20y1%3D%2220%22%20y2%3D%224%22%2F%3E%3Cline%20x1%3D%226%22%20x2%3D%226%22%20y1%3D%2220%22%20y2%3D%2214%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-color-picker::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22m19%2011-8-8-8.6%208.6a2%202%200%200%200%200%202.8l5.2%205.2c.8.8%202%20.8%202.8%200L19%2011Z%22%2F%3E%3Cpath%20d%3D%22m5%202%205%205%22%2F%3E%3Cpath%20d%3D%22M2%2013h15%22%2F%3E%3Cpath%20d%3D%22M22%2020a2%202%200%201%201-4%200c0-1.6%201.7-2.4%202-4%20.3%201.6%202%202.4%202%204Z%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-columns::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M9%203H5a2%202%200%200%200-2%202v4m6-6h10a2%202%200%200%201%202%202v4M9%203v18m0%200h10a2%202%200%200%200%202-2V9M9%2021H5a2%202%200%200%201-2-2V9m0%200h18%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-contracted::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22m9%2018%206-6-6-6%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-copy::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Crect%20width%3D%2214%22%20height%3D%2214%22%20x%3D%228%22%20y%3D%228%22%20rx%3D%222%22%20ry%3D%222%22%2F%3E%3Cpath%20d%3D%22M4%2016c-1.1%200-2-.9-2-2V4c0-1.1.9-2%202-2h10c1.1%200%202%20.9%202%202%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-cross::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M18%206%206%2018%22%2F%3E%3Cpath%20d%3D%22m6%206%2012%2012%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-csv::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M14.5%202H6a2%202%200%200%200-2%202v16a2%202%200%200%200%202%202h12a2%202%200%200%200%202-2V7.5L14.5%202z%22%2F%3E%3Cpolyline%20points%3D%2214%202%2014%208%2020%208%22%2F%3E%3Cpath%20d%3D%22M8%2013h2%22%2F%3E%3Cpath%20d%3D%22M8%2017h2%22%2F%3E%3Cpath%20d%3D%22M14%2013h2%22%2F%3E%3Cpath%20d%3D%22M14%2017h2%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-cut::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Ccircle%20cx%3D%226%22%20cy%3D%226%22%20r%3D%223%22%2F%3E%3Cpath%20d%3D%22M8.12%208.12%2012%2012%22%2F%3E%3Cpath%20d%3D%22M20%204%208.12%2015.88%22%2F%3E%3Ccircle%20cx%3D%226%22%20cy%3D%2218%22%20r%3D%223%22%2F%3E%3Cpath%20d%3D%22M14.8%2014.8%2020%2020%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-desc::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M12%205v14%22%2F%3E%3Cpath%20d%3D%22m19%2012-7%207-7-7%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-down::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M12%205v14%22%2F%3E%3Cpath%20d%3D%22m19%2012-7%207-7-7%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-excel::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M14.5%202H6a2%202%200%200%200-2%202v16a2%202%200%200%200%202%202h12a2%202%200%200%200%202-2V7.5L14.5%202z%22%2F%3E%3Cpolyline%20points%3D%2214%202%2014%208%2020%208%22%2F%3E%3Cpath%20d%3D%22M8%2013h2%22%2F%3E%3Cpath%20d%3D%22M8%2017h2%22%2F%3E%3Cpath%20d%3D%22M14%2013h2%22%2F%3E%3Cpath%20d%3D%22M14%2017h2%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-expanded::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22m15%2018-6-6%206-6%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-eye-slash::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M9.88%209.88a3%203%200%201%200%204.24%204.24%22%2F%3E%3Cpath%20d%3D%22M10.73%205.08A10.43%2010.43%200%200%201%2012%205c7%200%2010%207%2010%207a13.16%2013.16%200%200%201-1.67%202.68%22%2F%3E%3Cpath%20d%3D%22M6.61%206.61A13.526%2013.526%200%200%200%202%2012s3%207%2010%207a9.74%209.74%200%200%200%205.39-1.61%22%2F%3E%3Cline%20x1%3D%222%22%20x2%3D%2222%22%20y1%3D%222%22%20y2%3D%2222%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-eye::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M2%2012s3-7%2010-7%2010%207%2010%207-3%207-10%207-10-7-10-7Z%22%2F%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%223%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-filter::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M3%206h18%22%2F%3E%3Cpath%20d%3D%22M7%2012h10%22%2F%3E%3Cpath%20d%3D%22M10%2018h4%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-first::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22m17%2018-6-6%206-6%22%2F%3E%3Cpath%20d%3D%22M7%206v12%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-group::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M16%2012H3%22%2F%3E%3Cpath%20d%3D%22M16%2018H3%22%2F%3E%3Cpath%20d%3D%22M10%206H3%22%2F%3E%3Cpath%20d%3D%22M21%2018V8a2%202%200%200%200-2-2h-5%22%2F%3E%3Cpath%20d%3D%22m16%208-2-2%202-2%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-last::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22m7%2018%206-6-6-6%22%2F%3E%3Cpath%20d%3D%22M17%206v12%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-left::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22m12%2019-7-7%207-7%22%2F%3E%3Cpath%20d%3D%22M19%2012H5%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-linked::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M9%2017H7A5%205%200%200%201%207%207h2%22%2F%3E%3Cpath%20d%3D%22M15%207h2a5%205%200%201%201%200%2010h-2%22%2F%3E%3Cline%20x1%3D%228%22%20x2%3D%2216%22%20y1%3D%2212%22%20y2%3D%2212%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-loading::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cline%20x1%3D%2212%22%20x2%3D%2212%22%20y1%3D%222%22%20y2%3D%226%22%2F%3E%3Cline%20x1%3D%2212%22%20x2%3D%2212%22%20y1%3D%2218%22%20y2%3D%2222%22%2F%3E%3Cline%20x1%3D%224.93%22%20x2%3D%227.76%22%20y1%3D%224.93%22%20y2%3D%227.76%22%2F%3E%3Cline%20x1%3D%2216.24%22%20x2%3D%2219.07%22%20y1%3D%2216.24%22%20y2%3D%2219.07%22%2F%3E%3Cline%20x1%3D%222%22%20x2%3D%226%22%20y1%3D%2212%22%20y2%3D%2212%22%2F%3E%3Cline%20x1%3D%2218%22%20x2%3D%2222%22%20y1%3D%2212%22%20y2%3D%2212%22%2F%3E%3Cline%20x1%3D%224.93%22%20x2%3D%227.76%22%20y1%3D%2219.07%22%20y2%3D%2216.24%22%2F%3E%3Cline%20x1%3D%2216.24%22%20x2%3D%2219.07%22%20y1%3D%227.76%22%20y2%3D%224.93%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-maximize::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpolyline%20points%3D%2215%203%2021%203%2021%209%22%2F%3E%3Cpolyline%20points%3D%229%2021%203%2021%203%2015%22%2F%3E%3Cline%20x1%3D%2221%22%20x2%3D%2214%22%20y1%3D%223%22%20y2%3D%2210%22%2F%3E%3Cline%20x1%3D%223%22%20x2%3D%2210%22%20y1%3D%2221%22%20y2%3D%2214%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-menu::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cline%20x1%3D%224%22%20x2%3D%2220%22%20y1%3D%2212%22%20y2%3D%2212%22%2F%3E%3Cline%20x1%3D%224%22%20x2%3D%2220%22%20y1%3D%226%22%20y2%3D%226%22%2F%3E%3Cline%20x1%3D%224%22%20x2%3D%2220%22%20y1%3D%2218%22%20y2%3D%2218%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-menu-alt::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%225%22%20r%3D%220.75%22%20fill%3D%22%23D9D9D9%22%2F%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%220.75%22%20fill%3D%22%23D9D9D9%22%2F%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2219%22%20r%3D%220.75%22%20fill%3D%22%23D9D9D9%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-minimize::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpolyline%20points%3D%224%2014%2010%2014%2010%2020%22%2F%3E%3Cpolyline%20points%3D%2220%2010%2014%2010%2014%204%22%2F%3E%3Cline%20x1%3D%2214%22%20x2%3D%2221%22%20y1%3D%2210%22%20y2%3D%223%22%2F%3E%3Cline%20x1%3D%223%22%20x2%3D%2210%22%20y1%3D%2221%22%20y2%3D%2214%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-minus::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%2210%22%2F%3E%3Cpath%20d%3D%22M8%2012h8%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-next::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22m9%2018%206-6-6-6%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-none::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22m7%2015%205%205%205-5%22%2F%3E%3Cpath%20d%3D%22m7%209%205-5%205%205%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-not-allowed::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%2210%22%2F%3E%3Cpath%20d%3D%22m4.9%204.9%2014.2%2014.2%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-paste::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M15%202H9a1%201%200%200%200-1%201v2c0%20.6.4%201%201%201h6c.6%200%201-.4%201-1V3c0-.6-.4-1-1-1Z%22%2F%3E%3Cpath%20d%3D%22M8%204H6a2%202%200%200%200-2%202v14a2%202%200%200%200%202%202h12a2%202%200%200%200%202-2M16%204h2a2%202%200%200%201%202%202v2M11%2014h10%22%2F%3E%3Cpath%20d%3D%22m17%2010%204%204-4%204%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-pin::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cline%20x1%3D%2212%22%20x2%3D%2212%22%20y1%3D%2217%22%20y2%3D%2222%22%2F%3E%3Cpath%20d%3D%22M5%2017h14v-1.76a2%202%200%200%200-1.11-1.79l-1.78-.9A2%202%200%200%201%2015%2010.76V6h1a2%202%200%200%200%200-4H8a2%202%200%200%200%200%204h1v4.76a2%202%200%200%201-1.11%201.79l-1.78.9A2%202%200%200%200%205%2015.24Z%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-pivot::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M15%203v18%22%2F%3E%3Crect%20width%3D%2218%22%20height%3D%2218%22%20x%3D%223%22%20y%3D%223%22%20rx%3D%222%22%2F%3E%3Cpath%20d%3D%22M21%209H3%22%2F%3E%3Cpath%20d%3D%22M21%2015H3%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-plus::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%2210%22%2F%3E%3Cpath%20d%3D%22M8%2012h8%22%2F%3E%3Cpath%20d%3D%22M12%208v8%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-previous::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22m15%2018-6-6%206-6%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-right::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M5%2012h14%22%2F%3E%3Cpath%20d%3D%22m12%205%207%207-7%207%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-save::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M12%2017V3%22%2F%3E%3Cpath%20d%3D%22m6%2011%206%206%206-6%22%2F%3E%3Cpath%20d%3D%22M19%2021H5%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-small-left::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22m15%2018-6-6%206-6%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-small-right::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22m9%2018%206-6-6-6%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-tick::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M20%206%209%2017l-5-5%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-tree-closed::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22m9%2018%206-6-6-6%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-tree-indeterminate::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M5%2012h14%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-tree-open::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-unlinked::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M9%2017H7A5%205%200%200%201%207%207%22%2F%3E%3Cpath%20d%3D%22M15%207h2a5%205%200%200%201%204%208%22%2F%3E%3Cline%20x1%3D%228%22%20x2%3D%2212%22%20y1%3D%2212%22%20y2%3D%2212%22%2F%3E%3Cline%20x1%3D%222%22%20x2%3D%2222%22%20y1%3D%222%22%20y2%3D%2222%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-up::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22m5%2012%207-7%207%207%22%2F%3E%3Cpath%20d%3D%22M12%2019V5%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-grip::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Ccircle%20cx%3D%225%22%20cy%3D%228%22%20r%3D%220.5%22%2F%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%228%22%20r%3D%220.5%22%2F%3E%3Ccircle%20cx%3D%2219%22%20cy%3D%228%22%20r%3D%220.5%22%2F%3E%3Ccircle%20cx%3D%225%22%20cy%3D%2216%22%20r%3D%220.5%22%2F%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2216%22%20r%3D%220.5%22%2F%3E%3Ccircle%20cx%3D%2219%22%20cy%3D%2216%22%20r%3D%220.5%22%2F%3E%3Cg%20stroke%3D%22none%22%20fill%3D%22currentColor%22%3E%3Ccircle%20cx%3D%225%22%20cy%3D%228%22%20r%3D%221%22%2F%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%228%22%20r%3D%221%22%2F%3E%3Ccircle%20cx%3D%2219%22%20cy%3D%228%22%20r%3D%221%22%2F%3E%3Ccircle%20cx%3D%225%22%20cy%3D%2216%22%20r%3D%221%22%2F%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2216%22%20r%3D%221%22%2F%3E%3Ccircle%20cx%3D%2219%22%20cy%3D%2216%22%20r%3D%221%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E"); }
  & .ag-icon-settings::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22none%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke%3D%22black%22%20stroke-width%3D%221.5%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cstyle%3E*%20%7B%20vector-effect%3A%20non-scaling-stroke%3B%20%7D%3C%2Fstyle%3E%3Cpath%20d%3D%22M20%207h-9%22%2F%3E%3Cpath%20d%3D%22M14%2017H5%22%2F%3E%3Ccircle%20cx%3D%2217%22%20cy%3D%2217%22%20r%3D%223%22%2F%3E%3Ccircle%20cx%3D%227%22%20cy%3D%227%22%20r%3D%223%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-small-down::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22black%22%20stroke%3D%22none%22%20viewBox%3D%220%200%2032%2032%22%3E%3Cpath%20d%3D%22M7.334%2010.667%2016%2021.334l8.667-10.667H7.334Z%22%2F%3E%3C%2Fsvg%3E"); }
  & .ag-icon-small-up::before { mask-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20class%3D%22ag-icon%22%20fill%3D%22black%22%20stroke%3D%22none%22%20viewBox%3D%220%200%2032%2032%22%3E%3Cpath%20d%3D%22M7.334%2021.333%2016%2010.666l8.667%2010.667H7.334Z%22%2F%3E%3C%2Fsvg%3E"); }
}
:where(.ag-theme-tabStyle-5) {
  & .ag-tabs-header { background-color: var(--ag-tab-bar-background-color); border-bottom: var(--ag-tab-bar-border); display: flex; flex: 1 1 0%; gap: var(--ag-tab-spacing); padding: var(--ag-tab-bar-top-padding) var(--ag-tab-bar-horizontal-padding) 0; }
  & .ag-tabs-header-wrapper { display: flex; }
  & .ag-tabs-close-button-wrapper { align-items: center; border: 0px; display: flex; padding: var(--ag-spacing); }
  & :where(.ag-ltr) .ag-tabs-close-button-wrapper { border-right: 1px solid var(--ag-border-color); }
  & :where(.ag-rtl) .ag-tabs-close-button-wrapper { border-left: 1px solid var(--ag-border-color); }
  & .ag-tabs-close-button { background-color: unset; border: 0px; cursor: pointer; padding: 0px; }
  & .ag-tab {
  align-items: center; background-color: var(--ag-tab-background-color); border-left: var(--ag-tab-selected-border-width) solid transparent; border-right: var(--ag-tab-selected-border-width) solid transparent; color: var(--ag-tab-text-color); cursor: pointer; display: flex; flex: 1 1 0%; justify-content: center; padding: var(--ag-tab-top-padding) var(--ag-tab-horizontal-padding) var(--ag-tab-bottom-padding); position: relative;
  &:hover { background-color: var(--ag-tab-hover-background-color); color: var(--ag-tab-hover-text-color); }
  &.ag-tab-selected { background-color: var(--ag-tab-selected-background-color); color: var(--ag-tab-selected-text-color); }
  &::after { background-color: var(--ag-tab-selected-underline-color); bottom: 0px; content: ""; display: block; height: var(--ag-tab-selected-underline-width); left: 0px; opacity: 0; position: absolute; right: 0px; transition: opacity var(--ag-tab-selected-underline-transition-duration); }
  &.ag-tab-selected::after { opacity: 1; }
}
  & :where(.ag-ltr) .ag-tab {
  &.ag-tab-selected {
  &:where(:not(:first-of-type)) { border-left-color: var(--ag-tab-selected-border-color); }
  &:where(:not(:last-of-type)) { border-right-color: var(--ag-tab-selected-border-color); }
}
}
  & :where(.ag-rtl) .ag-tab {
  &.ag-tab-selected {
  &:where(:not(:first-of-type)) { border-right-color: var(--ag-tab-selected-border-color); }
  &:where(:not(:last-of-type)) { border-left-color: var(--ag-tab-selected-border-color); }
}
}
}
:where(.ag-theme-inputStyle-6) {
  & :where(.ag-input-field-input[type="number"]:not(.ag-number-field-input-stepper)) {
  appearance: textfield;
  &::-webkit-inner-spin-button, &::-webkit-outer-spin-button { appearance: none; margin: 0px; }
}
  & :where(input.ag-input-field-input:not([type]), input.ag-input-field-input[type="text"], input.ag-input-field-input[type="number"], input.ag-input-field-input[type="tel"], input.ag-input-field-input[type="date"], input.ag-input-field-input[type="datetime-local"], textarea.ag-input-field-input) {
  background-color: var(--ag-input-background-color); border: var(--ag-input-border); border-radius: var(--ag-input-border-radius); color: var(--ag-input-text-color); font-family: inherit; font-size: inherit; line-height: inherit; margin: 0px; min-height: var(--ag-input-height); padding: 0px;
  &:where(:disabled) { background-color: var(--ag-input-disabled-background-color); border: var(--ag-input-disabled-border); color: var(--ag-input-disabled-text-color); }
  &:where(:focus) { background-color: var(--ag-input-focus-background-color); border: var(--ag-input-focus-border); box-shadow: var(--ag-input-focus-shadow); color: var(--ag-input-focus-text-color); outline: none; }
  &:where(:invalid) { background-color: var(--ag-input-invalid-background-color); border: var(--ag-input-invalid-border); color: var(--ag-input-invalid-text-color); }
  &:where(.invalid) { background-color: var(--ag-input-invalid-background-color); border: var(--ag-input-invalid-border); color: var(--ag-input-invalid-text-color); }
  &::placeholder { color: var(--ag-input-placeholder-text-color); }
}
  & :where(.ag-ltr) :where(input.ag-input-field-input:not([type]), input.ag-input-field-input[type="text"], input.ag-input-field-input[type="number"], input.ag-input-field-input[type="tel"], input.ag-input-field-input[type="date"], input.ag-input-field-input[type="datetime-local"], textarea.ag-input-field-input) { padding-left: var(--ag-input-padding-start); }
  & :where(.ag-rtl) :where(input.ag-input-field-input:not([type]), input.ag-input-field-input[type="text"], input.ag-input-field-input[type="number"], input.ag-input-field-input[type="tel"], input.ag-input-field-input[type="date"], input.ag-input-field-input[type="datetime-local"], textarea.ag-input-field-input) { padding-right: var(--ag-input-padding-start); }
  & :where(.ag-column-select-header-filter-wrapper, .ag-filter-toolpanel-search, .ag-mini-filter, .ag-filter-filter) {
  & .ag-input-wrapper::before { background-color: currentcolor; color: var(--ag-input-icon-color); content: ""; display: block; height: 12px; mask-image: url("data:image/svg+xml;charset=utf-8;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMiIgaGVpZ2h0PSIxMiIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZS13aWR0aD0iMS41Ij48cGF0aCBkPSJNNS4zIDlhMy43IDMuNyAwIDEgMCAwLTcuNSAzLjcgMy43IDAgMCAwIDAgNy41Wk0xMC41IDEwLjUgOC4zIDguMiIvPjwvc3ZnPg=="); mask-position: center center; mask-repeat: no-repeat; opacity: 0.5; position: absolute; width: 12px; }
}
  & :where(.ag-ltr) :where(.ag-column-select-header-filter-wrapper, .ag-filter-toolpanel-search, .ag-mini-filter, .ag-filter-filter) {
  & .ag-input-wrapper::before { margin-left: var(--ag-spacing); }
  & .ag-number-field-input, & .ag-text-field-input { padding-left: calc(var(--ag-spacing)*1.5 + 12px); }
}
  & :where(.ag-rtl) :where(.ag-column-select-header-filter-wrapper, .ag-filter-toolpanel-search, .ag-mini-filter, .ag-filter-filter) {
  & .ag-input-wrapper::before { margin-right: var(--ag-spacing); }
  & .ag-number-field-input, & .ag-text-field-input { padding-right: calc(var(--ag-spacing)*1.5 + 12px); }
}
  & :where(input.ag-input-field-input:not([type]), input.ag-input-field-input[type="text"], input.ag-input-field-input[type="number"], input.ag-input-field-input[type="tel"], input.ag-input-field-input[type="date"], input.ag-input-field-input[type="datetime-local"], textarea.ag-input-field-input) {
  &:focus { box-shadow: var(--ag-focus-shadow); }
}
}
::-webkit-scrollbar { width: 10px; height: 10px; }
::-webkit-scrollbar-thumb { background: rgba(100, 116, 139, 0.55); border-radius: 6px; }
::-webkit-scrollbar-track { background: rgba(0, 0, 0, 0.04); }
* { scrollbar-width: thin; }
:where(.ag-theme-params-1) {
  --ag-accent-color: var(--ag-inherited-accent-color, #2196f3); --ag-advanced-filter-builder-button-bar-border: var(--ag-inherited-advanced-filter-builder-button-bar-border, solid 1px var(--ag-border-color)); --ag-advanced-filter-builder-column-pill-color: var(--ag-inherited-advanced-filter-builder-column-pill-color, #a6e194); --ag-advanced-filter-builder-indent-size: var(--ag-inherited-advanced-filter-builder-indent-size, calc( var(--ag-spacing)   *  2  +   var(--ag-icon-size) )); --ag-advanced-filter-builder-join-pill-color: var(--ag-inherited-advanced-filter-builder-join-pill-color, #f08e8d); --ag-advanced-filter-builder-option-pill-color: var(--ag-inherited-advanced-filter-builder-option-pill-color, #f3c08b); --ag-advanced-filter-builder-value-pill-color: var(--ag-inherited-advanced-filter-builder-value-pill-color, #85c0e4); --ag-background-color: var(--ag-inherited-background-color, #fff); --ag-border-color: var(--ag-inherited-border-color, color-mix(in srgb, transparent, var(--ag-foreground-color) 15%)); --ag-border-radius: var(--ag-inherited-border-radius, 4px); --ag-browser-color-scheme: var(--ag-inherited-browser-color-scheme, light); --ag-button-active-background-color: var(--ag-inherited-button-active-background-color, var(--ag-button-hover-background-color)); --ag-button-active-border: var(--ag-inherited-button-active-border, solid 1px var(--ag-accent-color)); --ag-button-active-text-color: var(--ag-inherited-button-active-text-color, var(--ag-button-hover-text-color)); --ag-button-background-color: var(--ag-inherited-button-background-color, var(--ag-background-color)); --ag-button-border: var(--ag-inherited-button-border, solid 1px var(--ag-border-color)); --ag-button-border-radius: var(--ag-inherited-button-border-radius, var(--ag-border-radius)); --ag-button-disabled-background-color: var(--ag-inherited-button-disabled-background-color, var(--ag-input-disabled-background-color)); --ag-button-disabled-border: var(--ag-inherited-button-disabled-border, var(--ag-input-disabled-border)); --ag-button-disabled-text-color: var(--ag-inherited-button-disabled-text-color, var(--ag-input-disabled-text-color)); --ag-button-font-weight: var(--ag-inherited-button-font-weight, normal); --ag-button-horizontal-padding: var(--ag-inherited-button-horizontal-padding, calc( var(--ag-spacing)   *  2)); --ag-button-hover-background-color: var(--ag-inherited-button-hover-background-color, var(--ag-row-hover-color)); --ag-button-hover-border: var(--ag-inherited-button-hover-border, var(--ag-button-border)); --ag-button-hover-text-color: var(--ag-inherited-button-hover-text-color, var(--ag-button-text-color)); --ag-button-text-color: var(--ag-inherited-button-text-color, inherit); --ag-button-vertical-padding: var(--ag-inherited-button-vertical-padding, var(--ag-spacing)); --ag-card-shadow: var(--ag-inherited-card-shadow, 0 1px 4px 1px #00000018); --ag-cell-editing-border: var(--ag-inherited-cell-editing-border, solid 1px var(--ag-accent-color)); --ag-cell-editing-shadow: var(--ag-inherited-cell-editing-shadow, var(--ag-card-shadow)); --ag-cell-font-family: var(--ag-inherited-cell-font-family, var(--ag-font-family)); --ag-cell-horizontal-padding: var(--ag-inherited-cell-horizontal-padding, calc( var(--ag-spacing)   *  2  *   var(--ag-cell-horizontal-padding-scale) )); --ag-cell-horizontal-padding-scale: var(--ag-inherited-cell-horizontal-padding-scale, 1); --ag-cell-text-color: var(--ag-inherited-cell-text-color, var(--ag-text-color)); --ag-cell-widget-spacing: var(--ag-inherited-cell-widget-spacing, calc( var(--ag-spacing)   *  1.5)); --ag-chart-menu-label-color: var(--ag-inherited-chart-menu-label-color, color-mix(in srgb, transparent, var(--ag-foreground-color) 80%)); --ag-chart-menu-panel-width: var(--ag-inherited-chart-menu-panel-width, 260px); --ag-checkbox-border-radius: var(--ag-inherited-checkbox-border-radius, var(--ag-border-radius)); --ag-checkbox-border-width: var(--ag-inherited-checkbox-border-width, 1px); --ag-checkbox-checked-background-color: var(--ag-inherited-checkbox-checked-background-color, var(--ag-accent-color)); --ag-checkbox-checked-border-color: var(--ag-inherited-checkbox-checked-border-color, var(--ag-checkbox-checked-background-color)); --ag-checkbox-checked-shape-color: var(--ag-inherited-checkbox-checked-shape-color, var(--ag-background-color)); --ag-checkbox-checked-shape-image: var(--ag-inherited-checkbox-checked-shape-image, url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2210%22%20height%3D%227%22%20fill%3D%22none%22%3E%3Cpath%20stroke%3D%22%23000%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke-width%3D%221.75%22%20d%3D%22M1%203.5%203.5%206l5-5%22%2F%3E%3C%2Fsvg%3E")); --ag-checkbox-indeterminate-background-color: var(--ag-inherited-checkbox-indeterminate-background-color, color-mix(in srgb, var(--ag-background-color), var(--ag-foreground-color) 30%)); --ag-checkbox-indeterminate-border-color: var(--ag-inherited-checkbox-indeterminate-border-color, var(--ag-checkbox-indeterminate-background-color)); --ag-checkbox-indeterminate-shape-color: var(--ag-inherited-checkbox-indeterminate-shape-color, var(--ag-background-color)); --ag-checkbox-indeterminate-shape-image: var(--ag-inherited-checkbox-indeterminate-shape-image, url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2210%22%20height%3D%222%22%20fill%3D%22none%22%3E%3Crect%20width%3D%2210%22%20height%3D%222%22%20fill%3D%22%23000%22%20rx%3D%221%22%2F%3E%3C%2Fsvg%3E")); --ag-checkbox-unchecked-background-color: var(--ag-inherited-checkbox-unchecked-background-color, var(--ag-background-color)); --ag-checkbox-unchecked-border-color: var(--ag-inherited-checkbox-unchecked-border-color, color-mix(in srgb, var(--ag-background-color), var(--ag-foreground-color) 30%)); --ag-chrome-background-color: var(--ag-inherited-chrome-background-color, color-mix(in srgb, var(--ag-background-color), var(--ag-foreground-color) 2%)); --ag-column-border: var(--ag-inherited-column-border, solid 1px transparent); --ag-column-drop-cell-background-color: var(--ag-inherited-column-drop-cell-background-color, color-mix(in srgb, transparent, var(--ag-foreground-color) 7.000000000000001%)); --ag-column-drop-cell-border: var(--ag-inherited-column-drop-cell-border, solid 1px color-mix(in srgb, transparent, var(--ag-foreground-color) 13%)); --ag-column-drop-cell-drag-handle-color: var(--ag-inherited-column-drop-cell-drag-handle-color, var(--ag-text-color)); --ag-column-drop-cell-text-color: var(--ag-inherited-column-drop-cell-text-color, var(--ag-text-color)); --ag-column-hover-color: var(--ag-inherited-column-hover-color, color-mix(in srgb, transparent, var(--ag-accent-color) 5%)); --ag-column-select-indent-size: var(--ag-inherited-column-select-indent-size, var(--ag-icon-size)); --ag-data-font-size: var(--ag-inherited-data-font-size, var(--ag-font-size)); --ag-dialog-border: var(--ag-inherited-dialog-border, solid 1px color-mix(in srgb, transparent, var(--ag-foreground-color) 20%)); --ag-dialog-shadow: var(--ag-inherited-dialog-shadow, var(--ag-popup-shadow)); --ag-drag-and-drop-image-background-color: var(--ag-inherited-drag-and-drop-image-background-color, var(--ag-background-color)); --ag-drag-and-drop-image-border: var(--ag-inherited-drag-and-drop-image-border, solid 1px var(--ag-border-color)); --ag-drag-and-drop-image-shadow: var(--ag-inherited-drag-and-drop-image-shadow, var(--ag-popup-shadow)); --ag-drag-handle-color: var(--ag-inherited-drag-handle-color, color-mix(in srgb, transparent, var(--ag-foreground-color) 70%)); --ag-dropdown-shadow: var(--ag-inherited-dropdown-shadow, var(--ag-card-shadow)); --ag-filter-tool-panel-group-indent: var(--ag-inherited-filter-tool-panel-group-indent, var(--ag-spacing)); --ag-find-active-match-background-color: var(--ag-inherited-find-active-match-background-color, #ffa500); --ag-find-active-match-color: var(--ag-inherited-find-active-match-color, var(--ag-foreground-color)); --ag-find-match-background-color: var(--ag-inherited-find-match-background-color, #ffff00); --ag-find-match-color: var(--ag-inherited-find-match-color, var(--ag-foreground-color)); --ag-focus-shadow: var(--ag-inherited-focus-shadow, 0px 0px 0px 3px color-mix(in srgb, transparent, var(--ag-accent-color) 50%)); --ag-font-family: var(--ag-inherited-font-family, "IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu); --ag-font-size: var(--ag-inherited-font-size, 14px); --ag-footer-row-border: var(--ag-inherited-footer-row-border, var(--ag-row-border)); --ag-foreground-color: var(--ag-inherited-foreground-color, #181d1f); --ag-header-background-color: var(--ag-inherited-header-background-color, var(--ag-chrome-background-color)); --ag-header-cell-background-transition-duration: var(--ag-inherited-header-cell-background-transition-duration, 0.2s); --ag-header-cell-hover-background-color: var(--ag-inherited-header-cell-hover-background-color, transparent); --ag-header-cell-moving-background-color: var(--ag-inherited-header-cell-moving-background-color, var(--ag-header-cell-hover-background-color)); --ag-header-column-border: var(--ag-inherited-header-column-border, none); --ag-header-column-border-height: var(--ag-inherited-header-column-border-height, 100%); --ag-header-column-resize-handle-color: var(--ag-inherited-header-column-resize-handle-color, var(--ag-border-color)); --ag-header-column-resize-handle-height: var(--ag-inherited-header-column-resize-handle-height, 30%); --ag-header-column-resize-handle-width: var(--ag-inherited-header-column-resize-handle-width, 2px); --ag-header-font-family: var(--ag-inherited-header-font-family, var(--ag-font-family)); --ag-header-font-size: var(--ag-inherited-header-font-size, var(--ag-font-size)); --ag-header-font-weight: var(--ag-inherited-header-font-weight, 500); --ag-header-height: var(--ag-inherited-header-height, calc(max( var(--ag-icon-size) ,  var(--ag-data-font-size) )  +   var(--ag-spacing)   *  4  *   var(--ag-header-vertical-padding-scale) )); --ag-header-row-border: var(--ag-inherited-header-row-border, solid 1px var(--ag-border-color)); --ag-header-text-color: var(--ag-inherited-header-text-color, var(--ag-text-color)); --ag-header-vertical-padding-scale: var(--ag-inherited-header-vertical-padding-scale, 1); --ag-icon-button-active-background-color: var(--ag-inherited-icon-button-active-background-color, color-mix(in srgb, transparent, var(--ag-accent-color) 28.000000000000004%)); --ag-icon-button-active-color: var(--ag-inherited-icon-button-active-color, var(--ag-accent-color)); --ag-icon-button-active-indicator-color: var(--ag-inherited-icon-button-active-indicator-color, var(--ag-accent-color)); --ag-icon-button-background-color: var(--ag-inherited-icon-button-background-color, transparent); --ag-icon-button-background-spread: var(--ag-inherited-icon-button-background-spread, 4px); --ag-icon-button-border-radius: var(--ag-inherited-icon-button-border-radius, 1px); --ag-icon-button-color: var(--ag-inherited-icon-button-color, var(--ag-icon-color)); --ag-icon-button-hover-background-color: var(--ag-inherited-icon-button-hover-background-color, color-mix(in srgb, transparent, var(--ag-foreground-color) 10%)); --ag-icon-button-hover-color: var(--ag-inherited-icon-button-hover-color, var(--ag-icon-button-color)); --ag-icon-color: var(--ag-inherited-icon-color, inherit); --ag-icon-size: var(--ag-inherited-icon-size, 16px); --ag-input-background-color: var(--ag-inherited-input-background-color, var(--ag-background-color)); --ag-input-border: var(--ag-inherited-input-border, solid 1px var(--ag-border-color)); --ag-input-border-radius: var(--ag-inherited-input-border-radius, var(--ag-border-radius)); --ag-input-disabled-background-color: var(--ag-inherited-input-disabled-background-color, color-mix(in srgb, var(--ag-background-color), var(--ag-foreground-color) 6%)); --ag-input-disabled-border: var(--ag-inherited-input-disabled-border, var(--ag-input-border)); --ag-input-disabled-text-color: var(--ag-inherited-input-disabled-text-color, color-mix(in srgb, transparent, var(--ag-text-color) 50%)); --ag-input-focus-background-color: var(--ag-inherited-input-focus-background-color, var(--ag-input-background-color)); --ag-input-focus-border: var(--ag-inherited-input-focus-border, solid 1px var(--ag-accent-color)); --ag-input-focus-shadow: var(--ag-inherited-input-focus-shadow, var(--ag-focus-shadow)); --ag-input-focus-text-color: var(--ag-inherited-input-focus-text-color, var(--ag-input-text-color)); --ag-input-height: var(--ag-inherited-input-height, calc(max( var(--ag-icon-size) ,  var(--ag-font-size) )  +   var(--ag-spacing)   *  2)); --ag-input-icon-color: var(--ag-inherited-input-icon-color, var(--ag-input-text-color)); --ag-input-invalid-background-color: var(--ag-inherited-input-invalid-background-color, var(--ag-input-background-color)); --ag-input-invalid-border: var(--ag-inherited-input-invalid-border, solid 1px var(--ag-invalid-color)); --ag-input-invalid-text-color: var(--ag-inherited-input-invalid-text-color, var(--ag-input-text-color)); --ag-input-padding-start: var(--ag-inherited-input-padding-start, var(--ag-spacing)); --ag-input-placeholder-text-color: var(--ag-inherited-input-placeholder-text-color, color-mix(in srgb, transparent, var(--ag-input-text-color) 50%)); --ag-input-text-color: var(--ag-inherited-input-text-color, var(--ag-text-color)); --ag-invalid-color: var(--ag-inherited-invalid-color, #e02525); --ag-list-item-height: var(--ag-inherited-list-item-height, calc(max( var(--ag-icon-size) ,  var(--ag-data-font-size) )  +   var(--ag-widget-vertical-spacing) )); --ag-menu-background-color: var(--ag-inherited-menu-background-color, color-mix(in srgb, var(--ag-background-color), var(--ag-foreground-color) 3%)); --ag-menu-border: var(--ag-inherited-menu-border, solid 1px color-mix(in srgb, transparent, var(--ag-foreground-color) 20%)); --ag-menu-separator-color: var(--ag-inherited-menu-separator-color, var(--ag-border-color)); --ag-menu-shadow: var(--ag-inherited-menu-shadow, var(--ag-popup-shadow)); --ag-menu-text-color: var(--ag-inherited-menu-text-color, color-mix(in srgb, var(--ag-background-color), var(--ag-foreground-color) 95%)); --ag-modal-overlay-background-color: var(--ag-inherited-modal-overlay-background-color, color-mix(in srgb, transparent, var(--ag-background-color) 66%)); --ag-odd-row-background-color: var(--ag-inherited-odd-row-background-color, var(--ag-background-color)); --ag-panel-background-color: var(--ag-inherited-panel-background-color, var(--ag-background-color)); --ag-panel-title-bar-background-color: var(--ag-inherited-panel-title-bar-background-color, var(--ag-header-background-color)); --ag-panel-title-bar-border: var(--ag-inherited-panel-title-bar-border, solid 1px var(--ag-border-color)); --ag-panel-title-bar-font-weight: var(--ag-inherited-panel-title-bar-font-weight, var(--ag-header-font-weight)); --ag-panel-title-bar-icon-color: var(--ag-inherited-panel-title-bar-icon-color, var(--ag-header-text-color)); --ag-panel-title-bar-text-color: var(--ag-inherited-panel-title-bar-text-color, var(--ag-header-text-color)); --ag-picker-button-background-color: var(--ag-inherited-picker-button-background-color, var(--ag-background-color)); --ag-picker-button-border: var(--ag-inherited-picker-button-border, solid 1px var(--ag-border-color)); --ag-picker-button-focus-background-color: var(--ag-inherited-picker-button-focus-background-color, var(--ag-background-color)); --ag-picker-button-focus-border: var(--ag-inherited-picker-button-focus-border, var(--ag-input-focus-border)); --ag-picker-list-background-color: var(--ag-inherited-picker-list-background-color, var(--ag-background-color)); --ag-picker-list-border: var(--ag-inherited-picker-list-border, solid 1px var(--ag-border-color)); --ag-pinned-column-border: var(--ag-inherited-pinned-column-border, solid 1px var(--ag-border-color)); --ag-pinned-row-border: var(--ag-inherited-pinned-row-border, solid 1px var(--ag-border-color)); --ag-popup-shadow: var(--ag-inherited-popup-shadow, 0 0 16px #00000026); --ag-radio-checked-shape-image: var(--ag-inherited-radio-checked-shape-image, url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%226%22%20height%3D%226%22%20fill%3D%22none%22%3E%3Ccircle%20cx%3D%223%22%20cy%3D%223%22%20r%3D%223%22%20fill%3D%22%23000%22%2F%3E%3C%2Fsvg%3E")); --ag-range-header-highlight-color: var(--ag-inherited-range-header-highlight-color, color-mix(in srgb, var(--ag-header-background-color), var(--ag-foreground-color) 8%)); --ag-range-selection-background-color: var(--ag-inherited-range-selection-background-color, color-mix(in srgb, transparent, var(--ag-accent-color) 20%)); --ag-range-selection-border-color: var(--ag-inherited-range-selection-border-color, var(--ag-accent-color)); --ag-range-selection-border-style: var(--ag-inherited-range-selection-border-style, solid); --ag-range-selection-chart-background-color: var(--ag-inherited-range-selection-chart-background-color, #0058FF1A); --ag-range-selection-chart-category-background-color: var(--ag-inherited-range-selection-chart-category-background-color, #00FF841A); --ag-range-selection-highlight-color: var(--ag-inherited-range-selection-highlight-color, color-mix(in srgb, transparent, var(--ag-accent-color) 50%)); --ag-row-border: var(--ag-inherited-row-border, solid 1px var(--ag-border-color)); --ag-row-group-indent-size: var(--ag-inherited-row-group-indent-size, calc( var(--ag-cell-widget-spacing)   +   var(--ag-icon-size) )); --ag-row-height: var(--ag-inherited-row-height, calc(max( var(--ag-icon-size) ,  var(--ag-data-font-size) )  +   var(--ag-spacing)   *  3.25  *   var(--ag-row-vertical-padding-scale) )); --ag-row-hover-color: var(--ag-inherited-row-hover-color, color-mix(in srgb, transparent, var(--ag-accent-color) 8%)); --ag-row-loading-skeleton-effect-color: var(--ag-inherited-row-loading-skeleton-effect-color, color-mix(in srgb, transparent, var(--ag-foreground-color) 15%)); --ag-row-numbers-selected-color: var(--ag-inherited-row-numbers-selected-color, color-mix(in srgb, transparent, var(--ag-accent-color) 50%)); --ag-row-vertical-padding-scale: var(--ag-inherited-row-vertical-padding-scale, 1); --ag-select-cell-background-color: var(--ag-inherited-select-cell-background-color, color-mix(in srgb, transparent, var(--ag-foreground-color) 7.000000000000001%)); --ag-select-cell-border: var(--ag-inherited-select-cell-border, solid 1px color-mix(in srgb, transparent, var(--ag-foreground-color) 13%)); --ag-selected-row-background-color: var(--ag-inherited-selected-row-background-color, color-mix(in srgb, transparent, var(--ag-accent-color) 12%)); --ag-set-filter-indent-size: var(--ag-inherited-set-filter-indent-size, var(--ag-icon-size)); --ag-side-bar-background-color: var(--ag-inherited-side-bar-background-color, var(--ag-chrome-background-color)); --ag-side-bar-panel-width: var(--ag-inherited-side-bar-panel-width, 250px); --ag-side-button-background-color: var(--ag-inherited-side-button-background-color, transparent); --ag-side-button-bar-background-color: var(--ag-inherited-side-button-bar-background-color, var(--ag-side-bar-background-color)); --ag-side-button-bar-top-padding: var(--ag-inherited-side-button-bar-top-padding, 0px); --ag-side-button-border: var(--ag-inherited-side-button-border, solid 1px transparent); --ag-side-button-hover-background-color: var(--ag-inherited-side-button-hover-background-color, var(--ag-side-button-background-color)); --ag-side-button-hover-text-color: var(--ag-inherited-side-button-hover-text-color, var(--ag-side-button-text-color)); --ag-side-button-left-padding: var(--ag-inherited-side-button-left-padding, var(--ag-spacing)); --ag-side-button-right-padding: var(--ag-inherited-side-button-right-padding, var(--ag-spacing)); --ag-side-button-selected-background-color: var(--ag-inherited-side-button-selected-background-color, var(--ag-background-color)); --ag-side-button-selected-border: var(--ag-inherited-side-button-selected-border, solid 1px var(--ag-border-color)); --ag-side-button-selected-text-color: var(--ag-inherited-side-button-selected-text-color, var(--ag-side-button-text-color)); --ag-side-button-selected-underline-color: var(--ag-inherited-side-button-selected-underline-color, transparent); --ag-side-button-selected-underline-transition-duration: var(--ag-inherited-side-button-selected-underline-transition-duration, 0s); --ag-side-button-selected-underline-width: var(--ag-inherited-side-button-selected-underline-width, 2px); --ag-side-button-text-color: var(--ag-inherited-side-button-text-color, var(--ag-text-color)); --ag-side-button-vertical-padding: var(--ag-inherited-side-button-vertical-padding, calc( var(--ag-spacing)   *  3)); --ag-side-panel-border: var(--ag-inherited-side-panel-border, solid 1px var(--ag-border-color)); --ag-spacing: var(--ag-inherited-spacing, 8px); --ag-status-bar-label-color: var(--ag-inherited-status-bar-label-color, var(--ag-foreground-color)); --ag-status-bar-label-font-weight: var(--ag-inherited-status-bar-label-font-weight, 500); --ag-status-bar-value-color: var(--ag-inherited-status-bar-value-color, var(--ag-foreground-color)); --ag-status-bar-value-font-weight: var(--ag-inherited-status-bar-value-font-weight, 500); --ag-subtle-text-color: var(--ag-inherited-subtle-text-color, color-mix(in srgb, transparent, var(--ag-text-color) 50%)); --ag-tab-background-color: var(--ag-inherited-tab-background-color, transparent); --ag-tab-bar-background-color: var(--ag-inherited-tab-bar-background-color, color-mix(in srgb, transparent, var(--ag-foreground-color) 5%)); --ag-tab-bar-border: var(--ag-inherited-tab-bar-border, solid 1px var(--ag-border-color)); --ag-tab-bar-horizontal-padding: var(--ag-inherited-tab-bar-horizontal-padding, 0px); --ag-tab-bar-top-padding: var(--ag-inherited-tab-bar-top-padding, 0px); --ag-tab-bottom-padding: var(--ag-inherited-tab-bottom-padding, var(--ag-spacing)); --ag-tab-horizontal-padding: var(--ag-inherited-tab-horizontal-padding, var(--ag-spacing)); --ag-tab-hover-background-color: var(--ag-inherited-tab-hover-background-color, var(--ag-tab-background-color)); --ag-tab-hover-text-color: var(--ag-inherited-tab-hover-text-color, var(--ag-text-color)); --ag-tab-selected-background-color: var(--ag-inherited-tab-selected-background-color, var(--ag-background-color)); --ag-tab-selected-border-color: var(--ag-inherited-tab-selected-border-color, var(--ag-border-color)); --ag-tab-selected-border-width: var(--ag-inherited-tab-selected-border-width, 1px); --ag-tab-selected-text-color: var(--ag-inherited-tab-selected-text-color, var(--ag-text-color)); --ag-tab-selected-underline-color: var(--ag-inherited-tab-selected-underline-color, transparent); --ag-tab-selected-underline-transition-duration: var(--ag-inherited-tab-selected-underline-transition-duration, 0s); --ag-tab-selected-underline-width: var(--ag-inherited-tab-selected-underline-width, 0px); --ag-tab-spacing: var(--ag-inherited-tab-spacing, 0); --ag-tab-text-color: var(--ag-inherited-tab-text-color, color-mix(in srgb, transparent, var(--ag-text-color) 70%)); --ag-tab-top-padding: var(--ag-inherited-tab-top-padding, var(--ag-spacing)); --ag-text-color: var(--ag-inherited-text-color, var(--ag-foreground-color)); --ag-toggle-button-height: var(--ag-inherited-toggle-button-height, 18px); --ag-toggle-button-off-background-color: var(--ag-inherited-toggle-button-off-background-color, color-mix(in srgb, var(--ag-background-color), var(--ag-foreground-color) 30%)); --ag-toggle-button-on-background-color: var(--ag-inherited-toggle-button-on-background-color, var(--ag-accent-color)); --ag-toggle-button-switch-background-color: var(--ag-inherited-toggle-button-switch-background-color, var(--ag-background-color)); --ag-toggle-button-switch-inset: var(--ag-inherited-toggle-button-switch-inset, 2px); --ag-toggle-button-width: var(--ag-inherited-toggle-button-width, 28px); --ag-tool-panel-separator-border: var(--ag-inherited-tool-panel-separator-border, solid 1px var(--ag-border-color)); --ag-tooltip-background-color: var(--ag-inherited-tooltip-background-color, var(--ag-chrome-background-color)); --ag-tooltip-border: var(--ag-inherited-tooltip-border, solid 1px var(--ag-border-color)); --ag-tooltip-text-color: var(--ag-inherited-tooltip-text-color, var(--ag-text-color)); --ag-value-change-delta-down-color: var(--ag-inherited-value-change-delta-down-color, #e53935); --ag-value-change-delta-up-color: var(--ag-inherited-value-change-delta-up-color, #43a047); --ag-value-change-value-highlight-background-color: var(--ag-inherited-value-change-value-highlight-background-color, #16a08580); --ag-widget-container-horizontal-padding: var(--ag-inherited-widget-container-horizontal-padding, calc( var(--ag-spacing)   *  1.5)); --ag-widget-container-vertical-padding: var(--ag-inherited-widget-container-vertical-padding, calc( var(--ag-spacing)   *  1.5)); --ag-widget-horizontal-spacing: var(--ag-inherited-widget-horizontal-spacing, calc( var(--ag-spacing)   *  1.5)); --ag-widget-vertical-spacing: var(--ag-inherited-widget-vertical-spacing, var(--ag-spacing)); --ag-wrapper-border: var(--ag-inherited-wrapper-border, solid 1px var(--ag-border-color)); --ag-wrapper-border-radius: var(--ag-inherited-wrapper-border-radius, 8px);
  :where([data-ag-theme-mode="light"]) & { --ag-background-color: var(--ag-inherited-background-color, #fff); --ag-border-color: var(--ag-inherited-border-color, color-mix(in srgb, transparent, var(--ag-foreground-color) 15%)); --ag-browser-color-scheme: var(--ag-inherited-browser-color-scheme, light); --ag-chrome-background-color: var(--ag-inherited-chrome-background-color, color-mix(in srgb, var(--ag-background-color), var(--ag-foreground-color) 2%)); --ag-foreground-color: var(--ag-inherited-foreground-color, #181d1f); }
  :where([data-ag-theme-mode="dark"]) & { --ag-advanced-filter-builder-column-pill-color: var(--ag-inherited-advanced-filter-builder-column-pill-color, #355f2d); --ag-advanced-filter-builder-join-pill-color: var(--ag-inherited-advanced-filter-builder-join-pill-color, #7a3a37); --ag-advanced-filter-builder-option-pill-color: var(--ag-inherited-advanced-filter-builder-option-pill-color, #5a3168); --ag-advanced-filter-builder-value-pill-color: var(--ag-inherited-advanced-filter-builder-value-pill-color, #374c86); --ag-background-color: var(--ag-inherited-background-color, hsl(217, 0%, 17%)); --ag-border-color: var(--ag-inherited-border-color, color-mix(in srgb, transparent, var(--ag-foreground-color) 15%)); --ag-browser-color-scheme: var(--ag-inherited-browser-color-scheme, dark); --ag-card-shadow: var(--ag-inherited-card-shadow, 0 1px 4px 1px #000A); --ag-checkbox-unchecked-border-color: var(--ag-inherited-checkbox-unchecked-border-color, color-mix(in srgb, var(--ag-background-color), var(--ag-foreground-color) 40%)); --ag-chrome-background-color: var(--ag-inherited-chrome-background-color, color-mix(in srgb, var(--ag-background-color), var(--ag-foreground-color) 5%)); --ag-find-active-match-color: var(--ag-inherited-find-active-match-color, var(--ag-background-color)); --ag-find-match-color: var(--ag-inherited-find-match-color, var(--ag-background-color)); --ag-foreground-color: var(--ag-inherited-foreground-color, #FFF); --ag-menu-background-color: var(--ag-inherited-menu-background-color, color-mix(in srgb, var(--ag-background-color), var(--ag-foreground-color) 10%)); --ag-popup-shadow: var(--ag-inherited-popup-shadow, 0 0px 20px #000A); --ag-row-hover-color: var(--ag-inherited-row-hover-color, color-mix(in srgb, transparent, var(--ag-accent-color) 15%)); --ag-selected-row-background-color: var(--ag-inherited-selected-row-background-color, color-mix(in srgb, transparent, var(--ag-accent-color) 20%)); --ag-toggle-button-off-background-color: var(--ag-inherited-toggle-button-off-background-color, color-mix(in srgb, var(--ag-background-color), var(--ag-foreground-color) 40%)); }
  :where([data-ag-theme-mode="dark-blue"]) & { --ag-advanced-filter-builder-column-pill-color: var(--ag-inherited-advanced-filter-builder-column-pill-color, #355f2d); --ag-advanced-filter-builder-join-pill-color: var(--ag-inherited-advanced-filter-builder-join-pill-color, #7a3a37); --ag-advanced-filter-builder-option-pill-color: var(--ag-inherited-advanced-filter-builder-option-pill-color, #5a3168); --ag-advanced-filter-builder-value-pill-color: var(--ag-inherited-advanced-filter-builder-value-pill-color, #374c86); --ag-background-color: var(--ag-inherited-background-color, #1f2836); --ag-border-color: var(--ag-inherited-border-color, color-mix(in srgb, transparent, var(--ag-foreground-color) 15%)); --ag-browser-color-scheme: var(--ag-inherited-browser-color-scheme, dark); --ag-card-shadow: var(--ag-inherited-card-shadow, 0 1px 4px 1px #000A); --ag-checkbox-unchecked-border-color: var(--ag-inherited-checkbox-unchecked-border-color, color-mix(in srgb, var(--ag-background-color), var(--ag-foreground-color) 40%)); --ag-chrome-background-color: var(--ag-inherited-chrome-background-color, color-mix(in srgb, var(--ag-background-color), var(--ag-foreground-color) 5%)); --ag-find-active-match-color: var(--ag-inherited-find-active-match-color, var(--ag-background-color)); --ag-find-match-color: var(--ag-inherited-find-match-color, var(--ag-background-color)); --ag-foreground-color: var(--ag-inherited-foreground-color, #FFF); --ag-menu-background-color: var(--ag-inherited-menu-background-color, color-mix(in srgb, var(--ag-background-color), var(--ag-foreground-color) 10%)); --ag-popup-shadow: var(--ag-inherited-popup-shadow, 0 0px 20px #000A); --ag-row-hover-color: var(--ag-inherited-row-hover-color, color-mix(in srgb, transparent, var(--ag-accent-color) 15%)); --ag-selected-row-background-color: var(--ag-inherited-selected-row-background-color, color-mix(in srgb, transparent, var(--ag-accent-color) 20%)); --ag-toggle-button-off-background-color: var(--ag-inherited-toggle-button-off-background-color, color-mix(in srgb, var(--ag-background-color), var(--ag-foreground-color) 40%)); }
}
:has(> :where(.ag-theme-params-1)):not(:where(.ag-theme-params-1)) {
  --ag-inherited-accent-color: var(--ag-accent-color); --ag-inherited-advanced-filter-builder-button-bar-border: var(--ag-advanced-filter-builder-button-bar-border); --ag-inherited-advanced-filter-builder-column-pill-color: var(--ag-advanced-filter-builder-column-pill-color); --ag-inherited-advanced-filter-builder-indent-size: var(--ag-advanced-filter-builder-indent-size); --ag-inherited-advanced-filter-builder-join-pill-color: var(--ag-advanced-filter-builder-join-pill-color); --ag-inherited-advanced-filter-builder-option-pill-color: var(--ag-advanced-filter-builder-option-pill-color); --ag-inherited-advanced-filter-builder-value-pill-color: var(--ag-advanced-filter-builder-value-pill-color); --ag-inherited-background-color: var(--ag-background-color); --ag-inherited-border-color: var(--ag-border-color); --ag-inherited-border-radius: var(--ag-border-radius); --ag-inherited-browser-color-scheme: var(--ag-browser-color-scheme); --ag-inherited-button-active-background-color: var(--ag-button-active-background-color); --ag-inherited-button-active-border: var(--ag-button-active-border); --ag-inherited-button-active-text-color: var(--ag-button-active-text-color); --ag-inherited-button-background-color: var(--ag-button-background-color); --ag-inherited-button-border: var(--ag-button-border); --ag-inherited-button-border-radius: var(--ag-button-border-radius); --ag-inherited-button-disabled-background-color: var(--ag-button-disabled-background-color); --ag-inherited-button-disabled-border: var(--ag-button-disabled-border); --ag-inherited-button-disabled-text-color: var(--ag-button-disabled-text-color); --ag-inherited-button-font-weight: var(--ag-button-font-weight); --ag-inherited-button-horizontal-padding: var(--ag-button-horizontal-padding); --ag-inherited-button-hover-background-color: var(--ag-button-hover-background-color); --ag-inherited-button-hover-border: var(--ag-button-hover-border); --ag-inherited-button-hover-text-color: var(--ag-button-hover-text-color); --ag-inherited-button-text-color: var(--ag-button-text-color); --ag-inherited-button-vertical-padding: var(--ag-button-vertical-padding); --ag-inherited-card-shadow: var(--ag-card-shadow); --ag-inherited-cell-editing-border: var(--ag-cell-editing-border); --ag-inherited-cell-editing-shadow: var(--ag-cell-editing-shadow); --ag-inherited-cell-font-family: var(--ag-cell-font-family); --ag-inherited-cell-horizontal-padding: var(--ag-cell-horizontal-padding); --ag-inherited-cell-horizontal-padding-scale: var(--ag-cell-horizontal-padding-scale); --ag-inherited-cell-text-color: var(--ag-cell-text-color); --ag-inherited-cell-widget-spacing: var(--ag-cell-widget-spacing); --ag-inherited-chart-menu-label-color: var(--ag-chart-menu-label-color); --ag-inherited-chart-menu-panel-width: var(--ag-chart-menu-panel-width); --ag-inherited-checkbox-border-radius: var(--ag-checkbox-border-radius); --ag-inherited-checkbox-border-width: var(--ag-checkbox-border-width); --ag-inherited-checkbox-checked-background-color: var(--ag-checkbox-checked-background-color); --ag-inherited-checkbox-checked-border-color: var(--ag-checkbox-checked-border-color); --ag-inherited-checkbox-checked-shape-color: var(--ag-checkbox-checked-shape-color); --ag-inherited-checkbox-checked-shape-image: var(--ag-checkbox-checked-shape-image); --ag-inherited-checkbox-indeterminate-background-color: var(--ag-checkbox-indeterminate-background-color); --ag-inherited-checkbox-indeterminate-border-color: var(--ag-checkbox-indeterminate-border-color); --ag-inherited-checkbox-indeterminate-shape-color: var(--ag-checkbox-indeterminate-shape-color); --ag-inherited-checkbox-indeterminate-shape-image: var(--ag-checkbox-indeterminate-shape-image); --ag-inherited-checkbox-unchecked-background-color: var(--ag-checkbox-unchecked-background-color); --ag-inherited-checkbox-unchecked-border-color: var(--ag-checkbox-unchecked-border-color); --ag-inherited-chrome-background-color: var(--ag-chrome-background-color); --ag-inherited-column-border: var(--ag-column-border); --ag-inherited-column-drop-cell-background-color: var(--ag-column-drop-cell-background-color); --ag-inherited-column-drop-cell-border: var(--ag-column-drop-cell-border); --ag-inherited-column-drop-cell-drag-handle-color: var(--ag-column-drop-cell-drag-handle-color); --ag-inherited-column-drop-cell-text-color: var(--ag-column-drop-cell-text-color); --ag-inherited-column-hover-color: var(--ag-column-hover-color); --ag-inherited-column-select-indent-size: var(--ag-column-select-indent-size); --ag-inherited-data-font-size: var(--ag-data-font-size); --ag-inherited-dialog-border: var(--ag-dialog-border); --ag-inherited-dialog-shadow: var(--ag-dialog-shadow); --ag-inherited-drag-and-drop-image-background-color: var(--ag-drag-and-drop-image-background-color); --ag-inherited-drag-and-drop-image-border: var(--ag-drag-and-drop-image-border); --ag-inherited-drag-and-drop-image-shadow: var(--ag-drag-and-drop-image-shadow); --ag-inherited-drag-handle-color: var(--ag-drag-handle-color); --ag-inherited-dropdown-shadow: var(--ag-dropdown-shadow); --ag-inherited-filter-tool-panel-group-indent: var(--ag-filter-tool-panel-group-indent); --ag-inherited-find-active-match-background-color: var(--ag-find-active-match-background-color); --ag-inherited-find-active-match-color: var(--ag-find-active-match-color); --ag-inherited-find-match-background-color: var(--ag-find-match-background-color); --ag-inherited-find-match-color: var(--ag-find-match-color); --ag-inherited-focus-shadow: var(--ag-focus-shadow); --ag-inherited-font-family: var(--ag-font-family); --ag-inherited-font-size: var(--ag-font-size); --ag-inherited-footer-row-border: var(--ag-footer-row-border); --ag-inherited-foreground-color: var(--ag-foreground-color); --ag-inherited-header-background-color: var(--ag-header-background-color); --ag-inherited-header-cell-background-transition-duration: var(--ag-header-cell-background-transition-duration); --ag-inherited-header-cell-hover-background-color: var(--ag-header-cell-hover-background-color); --ag-inherited-header-cell-moving-background-color: var(--ag-header-cell-moving-background-color); --ag-inherited-header-column-border: var(--ag-header-column-border); --ag-inherited-header-column-border-height: var(--ag-header-column-border-height); --ag-inherited-header-column-resize-handle-color: var(--ag-header-column-resize-handle-color); --ag-inherited-header-column-resize-handle-height: var(--ag-header-column-resize-handle-height); --ag-inherited-header-column-resize-handle-width: var(--ag-header-column-resize-handle-width); --ag-inherited-header-font-family: var(--ag-header-font-family); --ag-inherited-header-font-size: var(--ag-header-font-size); --ag-inherited-header-font-weight: var(--ag-header-font-weight); --ag-inherited-header-height: var(--ag-header-height); --ag-inherited-header-row-border: var(--ag-header-row-border); --ag-inherited-header-text-color: var(--ag-header-text-color); --ag-inherited-header-vertical-padding-scale: var(--ag-header-vertical-padding-scale); --ag-inherited-icon-button-active-background-color: var(--ag-icon-button-active-background-color); --ag-inherited-icon-button-active-color: var(--ag-icon-button-active-color); --ag-inherited-icon-button-active-indicator-color: var(--ag-icon-button-active-indicator-color); --ag-inherited-icon-button-background-color: var(--ag-icon-button-background-color); --ag-inherited-icon-button-background-spread: var(--ag-icon-button-background-spread); --ag-inherited-icon-button-border-radius: var(--ag-icon-button-border-radius); --ag-inherited-icon-button-color: var(--ag-icon-button-color); --ag-inherited-icon-button-hover-background-color: var(--ag-icon-button-hover-background-color); --ag-inherited-icon-button-hover-color: var(--ag-icon-button-hover-color); --ag-inherited-icon-color: var(--ag-icon-color); --ag-inherited-icon-size: var(--ag-icon-size); --ag-inherited-input-background-color: var(--ag-input-background-color); --ag-inherited-input-border: var(--ag-input-border); --ag-inherited-input-border-radius: var(--ag-input-border-radius); --ag-inherited-input-disabled-background-color: var(--ag-input-disabled-background-color); --ag-inherited-input-disabled-border: var(--ag-input-disabled-border); --ag-inherited-input-disabled-text-color: var(--ag-input-disabled-text-color); --ag-inherited-input-focus-background-color: var(--ag-input-focus-background-color); --ag-inherited-input-focus-border: var(--ag-input-focus-border); --ag-inherited-input-focus-shadow: var(--ag-input-focus-shadow); --ag-inherited-input-focus-text-color: var(--ag-input-focus-text-color); --ag-inherited-input-height: var(--ag-input-height); --ag-inherited-input-icon-color: var(--ag-input-icon-color); --ag-inherited-input-invalid-background-color: var(--ag-input-invalid-background-color); --ag-inherited-input-invalid-border: var(--ag-input-invalid-border); --ag-inherited-input-invalid-text-color: var(--ag-input-invalid-text-color); --ag-inherited-input-padding-start: var(--ag-input-padding-start); --ag-inherited-input-placeholder-text-color: var(--ag-input-placeholder-text-color); --ag-inherited-input-text-color: var(--ag-input-text-color); --ag-inherited-invalid-color: var(--ag-invalid-color); --ag-inherited-list-item-height: var(--ag-list-item-height); --ag-inherited-menu-background-color: var(--ag-menu-background-color); --ag-inherited-menu-border: var(--ag-menu-border); --ag-inherited-menu-separator-color: var(--ag-menu-separator-color); --ag-inherited-menu-shadow: var(--ag-menu-shadow); --ag-inherited-menu-text-color: var(--ag-menu-text-color); --ag-inherited-modal-overlay-background-color: var(--ag-modal-overlay-background-color); --ag-inherited-odd-row-background-color: var(--ag-odd-row-background-color); --ag-inherited-panel-background-color: var(--ag-panel-background-color); --ag-inherited-panel-title-bar-background-color: var(--ag-panel-title-bar-background-color); --ag-inherited-panel-title-bar-border: var(--ag-panel-title-bar-border); --ag-inherited-panel-title-bar-font-weight: var(--ag-panel-title-bar-font-weight); --ag-inherited-panel-title-bar-icon-color: var(--ag-panel-title-bar-icon-color); --ag-inherited-panel-title-bar-text-color: var(--ag-panel-title-bar-text-color); --ag-inherited-picker-button-background-color: var(--ag-picker-button-background-color); --ag-inherited-picker-button-border: var(--ag-picker-button-border); --ag-inherited-picker-button-focus-background-color: var(--ag-picker-button-focus-background-color); --ag-inherited-picker-button-focus-border: var(--ag-picker-button-focus-border); --ag-inherited-picker-list-background-color: var(--ag-picker-list-background-color); --ag-inherited-picker-list-border: var(--ag-picker-list-border); --ag-inherited-pinned-column-border: var(--ag-pinned-column-border); --ag-inherited-pinned-row-border: var(--ag-pinned-row-border); --ag-inherited-popup-shadow: var(--ag-popup-shadow); --ag-inherited-radio-checked-shape-image: var(--ag-radio-checked-shape-image); --ag-inherited-range-header-highlight-color: var(--ag-range-header-highlight-color); --ag-inherited-range-selection-background-color: var(--ag-range-selection-background-color); --ag-inherited-range-selection-border-color: var(--ag-range-selection-border-color); --ag-inherited-range-selection-border-style: var(--ag-range-selection-border-style); --ag-inherited-range-selection-chart-background-color: var(--ag-range-selection-chart-background-color); --ag-inherited-range-selection-chart-category-background-color: var(--ag-range-selection-chart-category-background-color); --ag-inherited-range-selection-highlight-color: var(--ag-range-selection-highlight-color); --ag-inherited-row-border: var(--ag-row-border); --ag-inherited-row-group-indent-size: var(--ag-row-group-indent-size); --ag-inherited-row-height: var(--ag-row-height); --ag-inherited-row-hover-color: var(--ag-row-hover-color); --ag-inherited-row-loading-skeleton-effect-color: var(--ag-row-loading-skeleton-effect-color); --ag-inherited-row-numbers-selected-color: var(--ag-row-numbers-selected-color); --ag-inherited-row-vertical-padding-scale: var(--ag-row-vertical-padding-scale); --ag-inherited-select-cell-background-color: var(--ag-select-cell-background-color); --ag-inherited-select-cell-border: var(--ag-select-cell-border); --ag-inherited-selected-row-background-color: var(--ag-selected-row-background-color); --ag-inherited-set-filter-indent-size: var(--ag-set-filter-indent-size); --ag-inherited-side-bar-background-color: var(--ag-side-bar-background-color); --ag-inherited-side-bar-panel-width: var(--ag-side-bar-panel-width); --ag-inherited-side-button-background-color: var(--ag-side-button-background-color); --ag-inherited-side-button-bar-background-color: var(--ag-side-button-bar-background-color); --ag-inherited-side-button-bar-top-padding: var(--ag-side-button-bar-top-padding); --ag-inherited-side-button-border: var(--ag-side-button-border); --ag-inherited-side-button-hover-background-color: var(--ag-side-button-hover-background-color); --ag-inherited-side-button-hover-text-color: var(--ag-side-button-hover-text-color); --ag-inherited-side-button-left-padding: var(--ag-side-button-left-padding); --ag-inherited-side-button-right-padding: var(--ag-side-button-right-padding); --ag-inherited-side-button-selected-background-color: var(--ag-side-button-selected-background-color); --ag-inherited-side-button-selected-border: var(--ag-side-button-selected-border); --ag-inherited-side-button-selected-text-color: var(--ag-side-button-selected-text-color); --ag-inherited-side-button-selected-underline-color: var(--ag-side-button-selected-underline-color); --ag-inherited-side-button-selected-underline-transition-duration: var(--ag-side-button-selected-underline-transition-duration); --ag-inherited-side-button-selected-underline-width: var(--ag-side-button-selected-underline-width); --ag-inherited-side-button-text-color: var(--ag-side-button-text-color); --ag-inherited-side-button-vertical-padding: var(--ag-side-button-vertical-padding); --ag-inherited-side-panel-border: var(--ag-side-panel-border); --ag-inherited-spacing: var(--ag-spacing); --ag-inherited-status-bar-label-color: var(--ag-status-bar-label-color); --ag-inherited-status-bar-label-font-weight: var(--ag-status-bar-label-font-weight); --ag-inherited-status-bar-value-color: var(--ag-status-bar-value-color); --ag-inherited-status-bar-value-font-weight: var(--ag-status-bar-value-font-weight); --ag-inherited-subtle-text-color: var(--ag-subtle-text-color); --ag-inherited-tab-background-color: var(--ag-tab-background-color); --ag-inherited-tab-bar-background-color: var(--ag-tab-bar-background-color); --ag-inherited-tab-bar-border: var(--ag-tab-bar-border); --ag-inherited-tab-bar-horizontal-padding: var(--ag-tab-bar-horizontal-padding); --ag-inherited-tab-bar-top-padding: var(--ag-tab-bar-top-padding); --ag-inherited-tab-bottom-padding: var(--ag-tab-bottom-padding); --ag-inherited-tab-horizontal-padding: var(--ag-tab-horizontal-padding); --ag-inherited-tab-hover-background-color: var(--ag-tab-hover-background-color); --ag-inherited-tab-hover-text-color: var(--ag-tab-hover-text-color); --ag-inherited-tab-selected-background-color: var(--ag-tab-selected-background-color); --ag-inherited-tab-selected-border-color: var(--ag-tab-selected-border-color); --ag-inherited-tab-selected-border-width: var(--ag-tab-selected-border-width); --ag-inherited-tab-selected-text-color: var(--ag-tab-selected-text-color); --ag-inherited-tab-selected-underline-color: var(--ag-tab-selected-underline-color); --ag-inherited-tab-selected-underline-transition-duration: var(--ag-tab-selected-underline-transition-duration); --ag-inherited-tab-selected-underline-width: var(--ag-tab-selected-underline-width); --ag-inherited-tab-spacing: var(--ag-tab-spacing); --ag-inherited-tab-text-color: var(--ag-tab-text-color); --ag-inherited-tab-top-padding: var(--ag-tab-top-padding); --ag-inherited-text-color: var(--ag-text-color); --ag-inherited-toggle-button-height: var(--ag-toggle-button-height); --ag-inherited-toggle-button-off-background-color: var(--ag-toggle-button-off-background-color); --ag-inherited-toggle-button-on-background-color: var(--ag-toggle-button-on-background-color); --ag-inherited-toggle-button-switch-background-color: var(--ag-toggle-button-switch-background-color); --ag-inherited-toggle-button-switch-inset: var(--ag-toggle-button-switch-inset); --ag-inherited-toggle-button-width: var(--ag-toggle-button-width); --ag-inherited-tool-panel-separator-border: var(--ag-tool-panel-separator-border); --ag-inherited-tooltip-background-color: var(--ag-tooltip-background-color); --ag-inherited-tooltip-border: var(--ag-tooltip-border); --ag-inherited-tooltip-text-color: var(--ag-tooltip-text-color); --ag-inherited-value-change-delta-down-color: var(--ag-value-change-delta-down-color); --ag-inherited-value-change-delta-up-color: var(--ag-value-change-delta-up-color); --ag-inherited-value-change-value-highlight-background-color: var(--ag-value-change-value-highlight-background-color); --ag-inherited-widget-container-horizontal-padding: var(--ag-widget-container-horizontal-padding); --ag-inherited-widget-container-vertical-padding: var(--ag-widget-container-vertical-padding); --ag-inherited-widget-horizontal-spacing: var(--ag-widget-horizontal-spacing); --ag-inherited-widget-vertical-spacing: var(--ag-widget-vertical-spacing); --ag-inherited-wrapper-border: var(--ag-wrapper-border); --ag-inherited-wrapper-border-radius: var(--ag-wrapper-border-radius);
  :where([data-ag-theme-mode="light"]) & { --ag-inherited-background-color: var(--ag-background-color); --ag-inherited-border-color: var(--ag-border-color); --ag-inherited-browser-color-scheme: var(--ag-browser-color-scheme); --ag-inherited-chrome-background-color: var(--ag-chrome-background-color); --ag-inherited-foreground-color: var(--ag-foreground-color); }
  :where([data-ag-theme-mode="dark"]) & { --ag-inherited-advanced-filter-builder-column-pill-color: var(--ag-advanced-filter-builder-column-pill-color); --ag-inherited-advanced-filter-builder-join-pill-color: var(--ag-advanced-filter-builder-join-pill-color); --ag-inherited-advanced-filter-builder-option-pill-color: var(--ag-advanced-filter-builder-option-pill-color); --ag-inherited-advanced-filter-builder-value-pill-color: var(--ag-advanced-filter-builder-value-pill-color); --ag-inherited-background-color: var(--ag-background-color); --ag-inherited-border-color: var(--ag-border-color); --ag-inherited-browser-color-scheme: var(--ag-browser-color-scheme); --ag-inherited-card-shadow: var(--ag-card-shadow); --ag-inherited-checkbox-unchecked-border-color: var(--ag-checkbox-unchecked-border-color); --ag-inherited-chrome-background-color: var(--ag-chrome-background-color); --ag-inherited-find-active-match-color: var(--ag-find-active-match-color); --ag-inherited-find-match-color: var(--ag-find-match-color); --ag-inherited-foreground-color: var(--ag-foreground-color); --ag-inherited-menu-background-color: var(--ag-menu-background-color); --ag-inherited-popup-shadow: var(--ag-popup-shadow); --ag-inherited-row-hover-color: var(--ag-row-hover-color); --ag-inherited-selected-row-background-color: var(--ag-selected-row-background-color); --ag-inherited-toggle-button-off-background-color: var(--ag-toggle-button-off-background-color); }
  :where([data-ag-theme-mode="dark-blue"]) & { --ag-inherited-advanced-filter-builder-column-pill-color: var(--ag-advanced-filter-builder-column-pill-color); --ag-inherited-advanced-filter-builder-join-pill-color: var(--ag-advanced-filter-builder-join-pill-color); --ag-inherited-advanced-filter-builder-option-pill-color: var(--ag-advanced-filter-builder-option-pill-color); --ag-inherited-advanced-filter-builder-value-pill-color: var(--ag-advanced-filter-builder-value-pill-color); --ag-inherited-background-color: var(--ag-background-color); --ag-inherited-border-color: var(--ag-border-color); --ag-inherited-browser-color-scheme: var(--ag-browser-color-scheme); --ag-inherited-card-shadow: var(--ag-card-shadow); --ag-inherited-checkbox-unchecked-border-color: var(--ag-checkbox-unchecked-border-color); --ag-inherited-chrome-background-color: var(--ag-chrome-background-color); --ag-inherited-find-active-match-color: var(--ag-find-active-match-color); --ag-inherited-find-match-color: var(--ag-find-match-color); --ag-inherited-foreground-color: var(--ag-foreground-color); --ag-inherited-menu-background-color: var(--ag-menu-background-color); --ag-inherited-popup-shadow: var(--ag-popup-shadow); --ag-inherited-row-hover-color: var(--ag-row-hover-color); --ag-inherited-selected-row-background-color: var(--ag-selected-row-background-color); --ag-inherited-toggle-button-off-background-color: var(--ag-toggle-button-off-background-color); }
}
`
