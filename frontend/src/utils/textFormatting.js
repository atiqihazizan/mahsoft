/**
 * Text Formatting Utilities
 * Collection of utility functions for text formatting and manipulation
 */

/**
 * Truncate text to specified length with ellipsis
 * @param {string} text - The text to truncate
 * @param {number} maxLength - Maximum length before truncation (default: 20)
 * @param {string} suffix - Suffix to add when truncated (default: '...')
 * @returns {string} - Truncated text with suffix if needed
 */
export const truncateText = (text, maxLength = 20, suffix = '...') => {
  if (!text) return ''
  if (text.length <= maxLength) return text
  return `${text.substring(0, maxLength)}${suffix}`
}

/**
 * Format text with conditional truncation
 * @param {string} value - The value to format
 * @param {number} maxLength - Maximum length before truncation (default: 20)
 * @returns {string} - Formatted text
 */
export const formatText = (value, maxLength = 20) => {
  return truncateText(value, maxLength)
}

/**
 * Capitalize first letter of each word
 * @param {string} text - The text to capitalize
 * @returns {string} - Capitalized text
 */
// export const capitalizeWords = (text) => {
//   if (!text) return ''
//   return text.replace(/\w\S*/g, (txt) =>
//     txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
//   )
// }

// export const toTitleCase = (text) => {
//   if (!text) return ''
//   return text.replace(/\w\S*/g, (txt) =>
//     txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
//   )
// }

// export const normalizeText = (text) => {
//   if (!text) return ''
//   return text.trim().replace(/\s+/g, ' ')
// }

// export const formatPhoneNumber = (phone) => {
//   if (!phone) return ''
//   const cleaned = phone.replace(/\D/g, '')
//   const match = cleaned.match(/^(\d{3})(\d{3})(\d{4})$/)
//   if (match) {
//     return `(${match[1]}) ${match[2]}-${match[3]}`
//   }
//   return phone
// }

// export const formatEmail = (email, maxLength = 30) => {
//   if (!email) return ''
//   if (email.length <= maxLength) return email
//   const [localPart, domain] = email.split('@')
//   if (!domain) return truncateText(email, maxLength)
//   const maxLocalLength = maxLength - domain.length - 1
//   if (maxLocalLength <= 0) return truncateText(email, maxLength)
//   return `${truncateText(localPart, maxLocalLength)}@${domain}`
// }

// export const formatName = (name, maxLength = 20) => {
//   if (!name) return ''
//   const capitalized = capitalizeWords(name)
//   return truncateText(capitalized, maxLength)
// }

// export const formatAddress = (address, maxLength = 30) => {
//   if (!address) return ''
//   return truncateText(normalizeText(address), maxLength)
// }

// export const formatDescription = (description, maxLength = 50) => {
//   if (!description) return ''
//   return truncateText(normalizeText(description), maxLength)
// }

export default { truncateText, formatText }
