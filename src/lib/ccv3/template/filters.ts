/**
 * Custom Nunjucks Filters
 *
 * Custom filter functions for template rendering
 * Extends Nunjucks with CCV3-specific and commonly-needed filters
 */

type FilterFunction = (value: unknown, ...args: any[]) => any

// ============================================================================
// String Filters
// ============================================================================

/**
 * Capitalize the first letter of a string
 */
export const capitalize: FilterFunction = function (str: unknown): string {
  if (str === null || str === undefined) {
    return ''
  }
  const s = String(str)
  if (s.length === 0) return s
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/**
 * Convert string to uppercase
 */
export const upper: FilterFunction = function (str: unknown): string {
  if (str === null || str === undefined) {
    return ''
  }
  return String(str).toUpperCase()
}

/**
 * Convert string to lowercase
 */
export const lower: FilterFunction = function (str: unknown): string {
  if (str === null || str === undefined) {
    return ''
  }
  return String(str).toLowerCase()
}

/**
 * Truncate string to specified length
 */
export const truncate: FilterFunction = function (
  str: unknown,
  length: number = 50,
  suffix: string = '...'
): string {
  if (str === null || str === undefined) {
    return ''
  }
  const s = String(str)
  if (s.length <= length) return s
  return s.slice(0, length - suffix.length) + suffix
}

/**
 * Truncate at word boundary
 */
export const truncateWords: FilterFunction = function (
  str: unknown,
  count: number = 10,
  suffix: string = '...'
): string {
  if (str === null || str === undefined) {
    return ''
  }
  const s = String(str)
  const words = s.split(/\s+/)
  if (words.length <= count) return s
  return words.slice(0, count).join(' ') + suffix
}

/**
 * Remove leading and trailing whitespace
 */
export const trim: FilterFunction = function (str: unknown): string {
  if (str === null || str === undefined) {
    return ''
  }
  return String(str).trim()
}

/**
 * Replace all occurrences of a string
 */
export const replace: FilterFunction = function (
  str: unknown,
  search: string,
  replacement: string
): string {
  if (str === null || str === undefined) {
    return ''
  }
  return String(str).split(search).join(replacement)
}

/**
 * Pad string to specified length
 */
export const pad: FilterFunction = function (
  str: unknown,
  length: number,
  padStr: string = ' '
): string {
  if (str === null || str === undefined) {
    return ''
  }
  const s = String(str)
  if (s.length >= length) return s
  return s.padStart(length, padStr)
}

/**
 * Repeat string n times
 */
export const repeat: FilterFunction = function (str: unknown, count: number): string {
  if (str === null || str === undefined) {
    return ''
  }
  const s = String(str)
  return s.repeat(Math.max(0, count))
}

// ============================================================================
// Array/Collection Filters
// ============================================================================

/**
 * Get length of array or string
 */
export const length: FilterFunction = function (value: unknown): number {
  if (value === null || value === undefined) {
    return 0
  }
  if (Array.isArray(value)) {
    return value.length
  }
  if (typeof value === 'object') {
    return Object.keys(value).length
  }
  return String(value).length
}

/**
 * Join array elements with separator
 */
export const join: FilterFunction = function (
  arr: unknown,
  separator: string = ', '
): string {
  if (!Array.isArray(arr)) {
    return ''
  }
  return arr.join(separator)
}

/**
 * Get first element of array
 */
export const first: FilterFunction = function <T>(value: unknown): T | string {
  if (!Array.isArray(value) || value.length === 0) {
    return ''
  }
  return value[0]
}

/**
 * Get last element of array
 */
export const last: FilterFunction = function <T>(value: unknown): T | string {
  if (!Array.isArray(value) || value.length === 0) {
    return ''
  }
  return value[value.length - 1]
}

/**
 * Get element at index
 */
export const at: FilterFunction = function <T>(value: unknown, index: number): T | string {
  if (!Array.isArray(value)) {
    return ''
  }
  const i = Number(index)
  if (i < 0 || i >= value.length) {
    return ''
  }
  return value[i]
}

/**
 * Random element from array
 */
export const random: FilterFunction = function <T>(value: unknown): T | string {
  if (!Array.isArray(value) || value.length === 0) {
    return ''
  }
  const index = Math.floor(Math.random() * value.length)
  return value[index]
}

/**
 * Unique elements in array
 */
export const unique: FilterFunction = function <T>(value: unknown): T[] {
  if (!Array.isArray(value)) {
    return []
  }
  return Array.from(new Set(value))
}

/**
 * Sort array
 */
export const sort: FilterFunction = function <T>(value: unknown, reverse: boolean = false): T[] {
  if (!Array.isArray(value)) {
    return []
  }
  const sorted = [...value].sort((a, b) => {
    if (a < b) return -1
    if (a > b) return 1
    return 0
  })
  return reverse ? sorted.reverse() : sorted
}

/**
 * Shuffle array
 */
export const shuffle: FilterFunction = function <T>(value: unknown): T[] {
  if (!Array.isArray(value)) {
    return []
  }
  const shuffled = [...value]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled
}

// ============================================================================
// Object Filters
// ============================================================================

/**
 * Get object keys
 */
export const keys: FilterFunction = function (obj: unknown): string[] {
  if (obj === null || obj === undefined || typeof obj !== 'object') {
    return []
  }
  return Object.keys(obj)
}

/**
 * Get object values
 */
export const values = function (obj: unknown): unknown[] {
  if (obj === null || obj === undefined || typeof obj !== 'object') {
    return []
  }
  return Object.values(obj)
}

/**
 * Pick specific keys from object
 */
export const pick: FilterFunction = function (
  obj: unknown,
  ...keys: string[]
): Record<string, unknown> {
  if (obj === null || obj === undefined || typeof obj !== 'object') {
    return {}
  }
  const result: Record<string, unknown> = {}
  for (const key of keys) {
    if (key in obj) {
      result[key] = (obj as Record<string, unknown>)[key]
    }
  }
  return result
}

/**
 * Omit specific keys from object
 */
export const omit: FilterFunction = function (
  obj: unknown,
  ...keys: string[]
): Record<string, unknown> {
  if (obj === null || obj === undefined || typeof obj !== 'object') {
    return {}
  }
  const result: Record<string, unknown> = {}
  const keySet = new Set(keys)
  for (const [key, value] of Object.entries(obj)) {
    if (!keySet.has(key)) {
      result[key] = value
    }
  }
  return result
}

// ============================================================================
// Formatting Filters
// ============================================================================

/**
 * Format value as JSON string
 */
export const json: FilterFunction = function (
  value: unknown,
  spacing: number = 2
): string {
  if (value === null || value === undefined) {
    return ''
  }
  return JSON.stringify(value, null, spacing)
}

/**
 * Format date
 */
export const date: FilterFunction = function (
  value: unknown,
  format: string = 'YYYY-MM-DD'
): string {
  if (!value || (typeof value === 'object' && Object.keys(value).length === 0)) {
    return ''
  }
  const date = value instanceof Date ? value : new Date(value as string | number)
  if (isNaN(date.getTime())) {
    return ''
  }

  // Simple date formatting (can be extended)
  const tokens: Record<string, () => string> = {
    'YYYY': () => date.getFullYear().toString(),
    'MM': () => String(date.getMonth() + 1).padStart(2, '0'),
    'DD': () => String(date.getDate()).padStart(2, '0'),
    'HH': () => String(date.getHours()).padStart(2, '0'),
    'mm': () => String(date.getMinutes()).padStart(2, '0'),
    'ss': () => String(date.getSeconds()).padStart(2, '0')
  }

  let result = format
  for (const [token, getValue] of Object.entries(tokens)) {
    result = result.replace(token, getValue())
  }
  return result
}

/**
 * Format number with thousands separator
 */
export const number: FilterFunction = function (
  value: unknown,
  decimals: number = 0,
  decimalSeparator: string = '.',
  thousandsSeparator: string = ','
): string {
  if (value === null || value === undefined || isNaN(Number(value))) {
    return ''
  }

  const num = Number(value)
  const [integer, decimal] = num.toFixed(decimals).split('.')

  const withThousands = integer.replace(
    /\B(?=(\d{3})+(?!\d))/g,
    thousandsSeparator
  )

  return decimal ? `${withThousands}${decimalSeparator}${decimal}` : withThousands
}

/**
 * Format percentage
 */
export const percent: FilterFunction = function (
  value: unknown,
  decimals: number = 1
): string {
  if (value === null || value === undefined || isNaN(Number(value))) {
    return ''
  }
  const num = Number(value)
  return `${(num * 100).toFixed(decimals)}%`
}

// ============================================================================
// Utility Filters
// ============================================================================

/**
 * Return default value if value is undefined/null/empty
 */
export const defaultValue: FilterFunction = function (value: unknown, defaultValue: unknown): unknown {
  if (
    value === null ||
    value === undefined ||
    value === '' ||
    (Array.isArray(value) && value.length === 0) ||
    (typeof value === 'object' && Object.keys(value).length === 0)
  ) {
    return defaultValue
  }
  return value
}

/**
 * Coerce value to string
 */
export const string: FilterFunction = function (value: unknown): string {
  if (value === null || value === undefined) {
    return ''
  }
  return String(value)
}

/**
 * Coerce value to number
 */
export const numberFilter: FilterFunction = function (value: unknown): number {
  if (value === null || value === undefined) {
    return 0
  }
  const num = Number(value)
  return isNaN(num) ? 0 : num
}

/**
 * Coerce value to boolean
 */
export const boolean: FilterFunction = function (value: unknown): boolean {
  if (value === null || value === undefined) {
    return false
  }
  if (typeof value === 'boolean') {
    return value
  }
  if (typeof value === 'number') {
    return value !== 0
  }
  if (typeof value === 'string') {
    const s = value.toLowerCase().trim()
    return s === 'true' || s === '1' || s === 'yes' || s === 'on'
  }
  return true
}

/**
 * Escape HTML
 */
export const escape: FilterFunction = function (str: unknown): string {
  if (str === null || str === undefined) {
    return ''
  }
  const s = String(str)
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Strip HTML tags
 */
export const stripTags: FilterFunction = function (str: unknown): string {
  if (str === null || str === undefined) {
    return ''
  }
  return String(str).replace(/<[^>]*>/g, '')
}

// ============================================================================
// Filter Registry
// ============================================================================

/**
 * All custom filters mapped by name
 */
export const allFilters: Record<string, FilterFunction> = {
  // String filters
  capitalize,
  upper,
  lower,
  truncate,
  truncateWords,
  trim,
  replace,
  pad,
  repeat,

  // Array filters
  length,
  join,
  first,
  last,
  at,
  random,
  unique,
  sort,
  shuffle,

  // Object filters
  keys,
  values,
  pick,
  omit,

  // Formatting filters
  json,
  date,
  number,
  percent,

  // Utility filters
  defaultValue,
  string,
  numberFilter,
  boolean,
  escape,
  stripTags
}

/**
 * Register all filters with Nunjucks environment
 */
export function registerFilters(nunjucks: any): void {
  for (const [name, filter] of Object.entries(allFilters)) {
    nunjucks.addFilter(name, filter)
  }
}

/**
 * Get filter by name
 */
export function getFilter(name: string): FilterFunction | undefined {
  return allFilters[name]
}

/**
 * Check if filter exists
 */
export function hasFilter(name: string): boolean {
  return name in allFilters
}

/**
 * Add custom filter
 */
export function addFilter(name: string, filter: FilterFunction): void {
  allFilters[name] = filter
}
