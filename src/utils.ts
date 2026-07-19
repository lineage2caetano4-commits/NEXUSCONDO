/**
 * Utility functions for date manipulation and normalization
 */

/**
 * Returns current date in local timezone formatted as YYYY-MM-DD
 */
export function getLocalDateString(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Normalizes any date string (dd/mm/yyyy or ISO) to YYYY-MM-DD
 */
export function normalizeDateToYYYYMMDD(dateStr: string): string {
  if (!dateStr) return '';
  
  const trimmed = dateStr.trim();
  
  // If it is in dd/mm/yyyy format
  if (trimmed.includes('/')) {
    const parts = trimmed.split('/');
    if (parts.length >= 3) {
      const day = parts[0].padStart(2, '0');
      const month = parts[1].padStart(2, '0');
      const yearWithTime = parts[2].trim();
      const year = yearWithTime.split(' ')[0]; // ignore time if present
      if (year.length === 4) {
        return `${year}-${month}-${day}`;
      }
    }
  }
  
  // Try to match ISO date YYYY-MM-DD
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[1]}-${match[2]}-${match[3]}`;
  }
  
  // Fallback try standard JS Date parsing
  try {
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) {
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    }
  } catch (e) {
    // Ignore error
  }
  
  return trimmed;
}

/**
 * Formats any date string (ISO or YYYY-MM-DD) to a clean DD/MM/YYYY HH:mm or DD/MM/YYYY
 */
export function formatDisplayDate(dateStr: string | undefined | null): string {
  if (!dateStr) return '';
  const trimmed = dateStr.trim();
  
  // If it's an ISO date string (contains T and ends with Z, or is YYYY-MM-DD format)
  if (trimmed.includes('T') || (trimmed.includes('-') && !trimmed.includes('/'))) {
    try {
      // Split off the time zone to avoid shifting hours if we just want to show the date
      // Or construct JS Date if it's full ISO
      const date = new Date(trimmed);
      if (!isNaN(date.getTime())) {
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        
        // Check if there is time portion
        if (trimmed.includes('T') || trimmed.includes(':')) {
          const hours = String(date.getHours()).padStart(2, '0');
          const minutes = String(date.getMinutes()).padStart(2, '0');
          return `${day}/${month}/${year} ${hours}:${minutes}`;
        }
        return `${day}/${month}/${year}`;
      }
    } catch (e) {
      // fallback
    }
  }
  
  return trimmed;
}

/**
 * Safely handles and cleans a photo URL, detecting Google Drive permissions issues or base64 data.
 */
export function cleanPhotoUrl(url: string | undefined | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('data:image')) {
    return '[Foto Anexada no Sistema]';
  }
  if (trimmed.includes('error_saving_photo')) {
    return '[Erro de Autorização do Google Drive - Veja Sincronização nas Configurações]';
  }
  return trimmed;
}


