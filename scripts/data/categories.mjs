// The docs' component categories, for scripts/generate-docs.mjs.
//
// Shopify's Custom Elements Manifest carries no category information, so this map is
// the one piece of docs taxonomy that cannot be derived from it. The category names and
// membership mirror the grouping Shopify uses on
// https://shopify.dev/docs/api/app-home/polaris-web-components so the sidebar reads the
// same way as the upstream reference.
//
// Sub-components that Shopify documents inside a parent's page rather than as their own
// sidebar entry (s-table-cell, s-option, s-grid-item, ...) are filed under the same
// category as their parent.
//
// scripts/lib/docs/model.mjs keeps this map honest in both directions: a tag listed here
// that no longer exists upstream, or a newly shipped Polaris component nobody has filed
// yet, fails `npm run docs:generate` loudly instead of silently skewing the sidebar.
export const CATEGORIES = [
  {
    text: 'Actions',
    tags: [
      's-button',
      's-button-group',
      's-clickable',
      's-clickable-chip',
      's-link',
      's-menu',
      's-press-button',
    ],
  },
  {
    text: 'Feedback and status',
    tags: ['s-badge', 's-banner', 's-empty-state', 's-progress', 's-spinner'],
  },
  {
    text: 'Forms',
    tags: [
      's-checkbox',
      's-choice',
      's-choice-list',
      's-color-field',
      's-color-picker',
      's-date-field',
      's-date-picker',
      's-drop-zone',
      's-email-field',
      's-money-field',
      's-number-field',
      's-option',
      's-option-group',
      's-password-field',
      's-search-field',
      's-select',
      's-switch',
      's-text-area',
      's-text-field',
      's-url-field',
    ],
  },
  {
    text: 'Layout and structure',
    tags: [
      's-box',
      's-divider',
      's-grid',
      's-grid-item',
      's-list-item',
      's-ordered-list',
      's-page',
      's-query-container',
      's-scroll-box',
      's-section',
      's-stack',
      's-table',
      's-table-body',
      's-table-cell',
      's-table-header',
      's-table-header-row',
      's-table-row',
      's-unordered-list',
    ],
  },
  {
    text: 'Media and visuals',
    tags: ['s-avatar', 's-icon', 's-image', 's-thumbnail'],
  },
  {
    text: 'Overlays',
    tags: ['s-modal', 's-popover'],
  },
  {
    text: 'Typography and content',
    tags: ['s-chip', 's-heading', 's-number', 's-paragraph', 's-text', 's-tooltip'],
  },
]
