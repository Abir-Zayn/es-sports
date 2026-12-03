import * as SecureStore from 'expo-secure-store';

import { loadSavedLocation, rememberLocation } from '../saved-location';

jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn() }));
const get = jest.mocked(SecureStore.getItemAsync);
const set = jest.mocked(SecureStore.setItemAsync);

describe('saved tournament location', () => {
  beforeEach(() => jest.clearAllMocks());

  it('offers a stored district and ground, but not a district the picker no longer lists or a broken entry', async () => {
    get.mockResolvedValueOnce(JSON.stringify({ city: 'Dhaka', venue: 'Mirpur' }));
    await expect(loadSavedLocation('u')).resolves.toEqual({ city: 'Dhaka', venue: 'Mirpur' });
    get.mockResolvedValueOnce(JSON.stringify({ city: 'Gazipur', venue: 'Mirpur' }));
    await expect(loadSavedLocation('u')).resolves.toBeNull();
    get.mockResolvedValueOnce('{oops');
    await expect(loadSavedLocation('u')).resolves.toBeNull();
  });

  it('keeps only a complete, trimmed location and never throws', async () => {
    await rememberLocation('u', { city: ' Dhaka ', venue: ' Mirpur ' });
    expect(set).toHaveBeenCalledWith('tournament-location-v1.u', JSON.stringify({ city: 'Dhaka', venue: 'Mirpur' }));
    set.mockClear();
    await rememberLocation('u', { city: 'Dhaka', venue: '' });
    expect(set).not.toHaveBeenCalled();
    set.mockRejectedValueOnce(new Error('full'));
    await expect(rememberLocation('u', { city: 'Dhaka', venue: 'Mirpur' })).resolves.toBeUndefined();
  });
});
