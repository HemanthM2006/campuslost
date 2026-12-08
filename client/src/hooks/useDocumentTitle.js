import { useLayoutEffect } from 'react';

export function useDocumentTitle(title) {
  useLayoutEffect(() => {
    if (title) {
      document.title = `${title} | CampusLost`;
    } else {
      document.title = 'CampusLost';
    }
  }, [title]);
}
