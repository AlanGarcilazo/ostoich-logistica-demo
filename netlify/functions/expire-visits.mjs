import { getStore } from '@netlify/blobs';

export default async function expireVisits() {
  const bucket = getStore({ name: 'ostoich-visitors-v1', consistency: 'strong' });
  const cutoff = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  for await (const page of bucket.list({ directories: true, paginate: true })) {
    for (const directory of page.directories) {
      const day = directory.replace(/\/$/, '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day >= cutoff) continue;
      for await (const group of bucket.list({ prefix: day + '/', paginate: true })) {
        await Promise.all(group.blobs.map(({ key }) => bucket.delete(key)));
      }
    }
  }
}

export const config = { schedule: '17 6 * * *' };
