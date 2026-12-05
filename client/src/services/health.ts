import { api, unwrap } from './api';

export async function getHealth() {
  const { data } = await unwrap(api.GET('/api/health'));
  return data;
}
