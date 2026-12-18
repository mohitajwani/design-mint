/**
 * Extended UI Components: NumberInput (Stepper), SearchBar, Skeleton, CircularTimer
 */

import { ComponentDefinition } from '../schemas/component.js';

export const NumberInputComponent: ComponentDefinition = {
  name: 'NumberInput',
  category: 'inputs',
  description: 'Numeric stepper input with decrement/increment icon buttons and min/max boundary states.',
  props: [
    { name: 'value', type: 'number', required: true, description: 'Current numeric value' },
    { name: 'min', type: 'number', required: false, description: 'Minimum allowed value' },
    { name: 'max', type: 'number', required: false, description: 'Maximum allowed value' },
    { name: 'step', type: 'number', required: false, default: 1, description: 'Increment/decrement step' },
    { name: 'disabled', type: 'boolean', required: false, default: false, description: 'Disables stepper' },
    { name: 'error', type: 'string', required: false, description: 'Validation error message' },
  ],
  variants: {
    size: ['s24', 's32', 's40'],
    state: ['default', 'filled', 'active', 'error', 'disabled', 'at-minimum', 'at-maximum'],
  },
  tokens: {
    colors: {
      background: 'surface.default',
      border: 'border.default',
      text: 'text.primary',
      focusRing: 'focus.ring',
    },
  },
  accessibility: {
    role: 'spinbutton',
    screenReader: {
      roleDescription: 'Numeric stepper with increment and decrement buttons',
    },
    touch: { minTargetSize: '44px', haptic: { onTap: 'selection' } },
    keyboard: { focusable: true },
  },
  guidelines: {
    whenToUse: 'Use for bounded numeric quantities like order lots, item counts, or seat selection.',
    do: ['Auto-disable the minus button when value reaches min', 'Provide clear +/- accessible labels'],
    dont: ['Allow stepping past min or max silently'],
  },
};

export const SearchBarComponent: ComponentDefinition = {
  name: 'SearchBar',
  category: 'inputs',
  description: 'Search input with leading search icon, optional keyboard shortcut badge, and clear button.',
  props: [
    { name: 'value', type: 'string', required: true, description: 'Current search query' },
    { name: 'placeholder', type: 'string', required: false, default: 'Search...', description: 'Placeholder text' },
    { name: 'shortcut', type: 'string', required: false, description: 'Optional keyboard shortcut hint (e.g. ⌘K)' },
    { name: 'onClear', type: '() => void', required: false, description: 'Clears the search query' },
  ],
  variants: {
    size: ['s32', 's40'],
    state: ['default', 'hover', 'active', 'typing', 'filled'],
  },
  tokens: {
    colors: {
      background: 'surface.subtle',
      border: 'border.default',
      text: 'text.primary',
      focusRing: 'focus.ring',
    },
  },
  accessibility: {
    role: 'searchbox',
    screenReader: {
      roleDescription: 'Search input with clear button',
    },
    touch: { minTargetSize: '44px' },
    keyboard: { focusable: true },
  },
  guidelines: {
    whenToUse: 'Use for filtering lists, navigating large catalogs, or global command palettes.',
    do: ['Show a clear button whenever the query is non-empty', 'Support Escape to clear or blur'],
    dont: ['Use placeholder text as the only accessible label'],
  },
};

export const SkeletonComponent: ComponentDefinition = {
  name: 'Skeleton',
  category: 'feedback',
  description: 'Animated loading placeholder that preserves layout geometry while content loads.',
  props: [
    { name: 'variant', type: "'text' | 'rect' | 'circle'", required: false, default: 'rect', description: 'Shape variant' },
    { name: 'width', type: 'string | number', required: false, description: 'Width of placeholder' },
    { name: 'height', type: 'string | number', required: false, description: 'Height of placeholder' },
  ],
  variants: {
    surface: ['standard', 'on-card'],
  },
  tokens: {
    colors: {
      background: 'neutral.200',
      shimmer: 'neutral.100',
    },
  },
  accessibility: {
    role: 'status',
    screenReader: {
      roleDescription: 'Loading placeholder',
    },
  },
  guidelines: {
    whenToUse: 'Use while async content is loading to prevent layout shift.',
    do: ['Disable shimmer animation when prefers-reduced-motion is enabled'],
    dont: ['Use skeletons for operations shorter than 300ms'],
  },
};

export const CircularTimerComponent: ComponentDefinition = {
  name: 'CircularTimer',
  category: 'feedback',
  description: 'Radial countdown indicator with track, progress arc, and centered MM:SS time readout.',
  props: [
    { name: 'totalSeconds', type: 'number', required: true, description: 'Total countdown duration in seconds' },
    { name: 'remainingSeconds', type: 'number', required: true, description: 'Remaining seconds' },
    { name: 'sizePx', type: 'number', required: false, default: 188, description: 'Diameter in pixels' },
  ],
  variants: {
    state: ['running', 'paused', 'completed'],
  },
  tokens: {
    colors: {
      track: 'neutral.200',
      arc: 'primary.500',
      text: 'text.primary',
    },
  },
  accessibility: {
    role: 'timer',
    screenReader: {
      roleDescription: 'Countdown timer',
    },
  },
  guidelines: {
    whenToUse: 'Use for OTP expiration, mandate approvals, or time-boxed user actions.',
    do: ['Format remaining time clearly as MM:SS'],
    dont: ['Spam screen readers with every second tick'],
  },
};
