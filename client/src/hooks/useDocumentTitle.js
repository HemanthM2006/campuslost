import { useEffect } from 'react';

export function useDocumentTitle(title) {
  useEffect(() => {
    if (title) {
      document.title = `${title} | CampusLost`;
    } else {
      document.title = 'CampusLost';
    }
  }, [title]);
}
