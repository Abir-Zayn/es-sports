import { supabase } from '@/lib/supabase';

import { BANGLADESH_DISTRICTS } from '../../create/districts';
import { addVenue, fetchVenues } from '../venues-repository';

jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn(), rpc: jest.fn() } }));

function answer(result: { data: unknown; error: unknown }) {
  const request = { select: jest.fn(), in: jest.fn(), ilike: jest.fn(), order: jest.fn(), limit: jest.fn(), then: (done: (value: unknown) => void) => done(result) };
  for (const step of [request.select, request.in, request.ilike, request.order, request.limit]) step.mockReturnValue(request);
  jest.mocked(supabase.from).mockReturnValue(request as never);
  return request;
}

describe('shared venues', () => {
  it('searches one district, with LIKE wildcards in the typed text neutralised', async () => {
    const request = answer({ data: [{ district: 'Dhaka', name: '100% Field' }], error: null });
    await expect(fetchVenues('Dhaka', '100%')).resolves.toEqual([{ city: 'Dhaka', venue: '100% Field' }]);
    expect(request.in).toHaveBeenCalledWith('district', ['Dhaka']);
    expect(request.ilike).toHaveBeenCalledWith('name', '%100_%');
  });

  it('lists every offered district when none is chosen', async () => {
    const request = answer({ data: [], error: null });
    await fetchVenues('', '');
    expect(request.in).toHaveBeenCalledWith('district', [...BANGLADESH_DISTRICTS]);
    expect(request.ilike).not.toHaveBeenCalled();
  });

  it('reports a failed search or save', async () => {
    const error = { code: 'EV001', message: 'limit' };
    answer({ data: null, error });
    await expect(fetchVenues('Dhaka', '')).rejects.toBe(error);
    jest.mocked(supabase.rpc).mockResolvedValue({ data: null, error } as never);
    await expect(addVenue({ city: 'Dhaka', venue: 'Field' })).rejects.toBe(error);
    expect(supabase.rpc).toHaveBeenCalledWith('add_venue', { p_district: 'Dhaka', p_name: 'Field' });
  });
});
