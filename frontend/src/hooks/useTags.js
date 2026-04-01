import { useState, useEffect } from 'react';
import api from '../services/api';

export function useTags() {
  const [tags, setTags] = useState([]);

  useEffect(() => {
    api.get('/tags')
      .then((res) => setTags(res.data.map((t) => t.name)))
      .catch(() => setTags([]));
  }, []);

  return tags;
}
