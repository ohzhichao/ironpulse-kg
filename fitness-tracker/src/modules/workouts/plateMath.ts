export const STANDARD_KG_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25] as const

/**
 * Returns the plates needed per side for a standard 20 kg barbell (or custom barKg).
 * Returns [] for an empty bar, or null if totalKg is below barKg or cannot be formed
 * with standard 1.25 kg minimum plates.
 */
export function getBarbellPlatesPerSide(totalKg: number, barKg = 20): number[] | null {
  const totalHundredths = Math.round(totalKg * 100)
  const barHundredths = Math.round(barKg * 100)

  if (totalHundredths < barHundredths) {
    return null
  }
  if (totalHundredths === barHundredths) {
    return []
  }

  const diffHundredths = totalHundredths - barHundredths
  if (diffHundredths % 2 !== 0) {
    return null
  }

  let remainingPerSide = diffHundredths / 2
  const plates: number[] = []

  for (const plate of STANDARD_KG_PLATES) {
    const plateHundredths = Math.round(plate * 100)
    while (remainingPerSide >= plateHundredths) {
      plates.push(plate)
      remainingPerSide -= plateHundredths
    }
  }

  if (remainingPerSide !== 0) {
    return null
  }

  return plates
}

export function formatPlateSummary(totalKg: number, barKg = 20): string | null {
  const plates = getBarbellPlatesPerSide(totalKg, barKg)
  if (plates === null) return null
  if (plates.length === 0) return `Empty ${barKg} kg bar`
  return `${barKg}kg bar + [${plates.join(' + ')}] / side`
}
