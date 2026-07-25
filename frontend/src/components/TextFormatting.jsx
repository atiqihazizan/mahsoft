import React from 'react'

// export const parseStructuredDescription = (text) => {
//   if (!text) return []
//   const lines = text.split('\n').filter(line => line.trim())
//   const parsed = []
//   let currentTitle = null
//   lines.forEach((line) => {
//     const trimmedLine = line.trim()
//     if (trimmedLine.startsWith('**') && trimmedLine.endsWith('**')) {
//       currentTitle = { title: trimmedLine.slice(2, -2), items: [] }
//       parsed.push(currentTitle)
//     } else if (currentTitle) {
//       currentTitle.items.push(trimmedLine)
//     } else {
//       parsed.push({ title: null, items: [trimmedLine] })
//     }
//   })
//   return parsed
// }

// export const parseWhatsAppText = (text) => {
//   if (!text) return ''
//   let parsedText = text
//   parsedText = parsedText.replace(/\*([^*]+)\*/g, '**$1**')
//   parsedText = parsedText.replace(/_([^_]+)_/g, '*$1*')
//   parsedText = parsedText.replace(/~([^~]+)~/g, '~~$1~~')
//   return parsedText
// }

export const renderWhatsAppText = (text) => {
  if (!text) return ''

  return text.split('\n').map((line, lineIndex) => {
    if (line.trim() === '') {
      return <div key={lineIndex} style={{ height: '16px' }} />
    }

    const patterns = [
      { regex: /\*\*([^*]+)\*\*/g, type: 'bold' },
      { regex: /\*([^*]+)\*/g, type: 'italic' },
      { regex: /~~([^~]+)~~/g, type: 'strikethrough' },
      { regex: /`([^`]+)`/g, type: 'monospace' }
    ]

    const matches = []
    patterns.forEach(pattern => {
      let match
      while ((match = pattern.regex.exec(line)) !== null) {
        matches.push({
          start: match.index,
          end: match.index + match[0].length,
          text: match[1],
          type: pattern.type
        })
      }
    })

    matches.sort((a, b) => a.start - b.start)

    const filteredMatches = []
    let lastEnd = 0
    matches.forEach(match => {
      if (match.start >= lastEnd) {
        filteredMatches.push(match)
        lastEnd = match.end
      }
    })

    const parts = []
    let currentIndex = 0

    filteredMatches.forEach(match => {
      if (match.start > currentIndex) {
        parts.push(line.substring(currentIndex, match.start))
      }
      const className = {
        bold: 'font-bold',
        italic: 'italic',
        strikethrough: 'line-through',
        monospace: 'font-mono bg-gray-100 px-1 rounded text-xs'
      }[match.type] || ''
      parts.push(
        <span key={`${lineIndex}-${match.start}`} className={className}>
          {match.text}
        </span>
      )
      currentIndex = match.end
    })

    if (currentIndex < line.length) {
      parts.push(line.substring(currentIndex))
    }

    return (
      <div key={lineIndex} style={{ marginBottom: '0.25rem' }}>
        {parts.length > 0 ? parts : line}
      </div>
    )
  })
}

// export const renderSimpleText = (text) => { ... }
// export const renderInlineFormatting = (text) => { ... }
// export const renderStructuredText = (text, options = {}) => { ... }
// export const getFormatInstructions = (variant) => { ... }
// export const validateTextFormat = (text, variant) => { ... }
// export const convertTextFormat = (text, fromVariant, toVariant) => { ... }
// export const getPreviewText = (text, variant) => { ... }

export default { renderWhatsAppText }
