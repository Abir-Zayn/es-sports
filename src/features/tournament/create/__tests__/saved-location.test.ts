import * as SecureStore from 'expo-secure-store';

import { loadSavedLocations, rememberLocation } from '../saved-location';

jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn() }));
const get = jest.mocked(SecureStore.getItemAsync);
const set = jest.mocked(SecureStore.setItemAsync);
const dhaka = { city: 'Dhaka', venue: 'Mirpur' };
const sylhet = { city: 'Sylhet', venue: 'Stadium Ground' };

describe('saved tournament locations', () => {
  beforeEach(() => { jest.clearAllMocks(); get.mockResolvedValue(null); });

  it('loads the list, or the single location older versions stored, without districts the picker no longer lists', async () => {
    get.mockResolvedValueOnce(JSON.stringify([dhaka, { city: 'Gazipur', venue: 'Field' }, sylhet]));
    await expect(loadSavedLocations('u')).resolves.toEqual([dhaka, sylhet]);
    get.mockResolvedValueOnce(JSON.stringify(dhaka));
    await expect(loadSavedLocations('u')).resolves.toEqual([dhaka]);
    get.mockResolvedValueOnce('{oops');
    await expect(loadSavedLocations('u')).resolves.toEqual([]);
  });

  it('puts the location first, once, trimmed', async () => {
    get.mockResolvedValue(JSON.stringify([sylhet, dhaka]));
    await rememberLocation('u', { city: ' Dhaka ', venue: ' MIRPUR ' });
    expect(set).toHaveBeenCalledWith('tournament-location-v1.u', JSON.stringify([{ city: 'Dhaka', venue: 'MIRPUR' }, sylhet]));
  });

  it('drops the oldest locations to fit SecureStore, even with long Bangla names', async () => {
    get.mockResolvedValue(JSON.stringify(Array.from({ length: 20 }, (_, i) => ({ city: 'Dhaka', venue: `${'মাঠ'.repeat(20)}${i}` }))));
    await rememberLocation('u', dhaka);
    const value = set.mock.calls[0]?.[1] ?? '';
    expect(new TextEncoder().encode(value).length).toBeLessThanOrEqual(2048);
    expect(JSON.parse(value)[0]).toEqual(dhaka);
    expect(JSON.parse(value).length).toBeGreaterThan(1);
  });

  it('skips an incomplete location and never throws', async () => {
    await rememberLocation('u', { city: 'Dhaka', venue: '' });
    expect(set).not.toHaveBeenCalled();
    set.mockRejectedValueOnce(new Error('full'));
    await expect(rememberLocation('u', dhaka)).resolves.toBeUndefined();
  });
});
