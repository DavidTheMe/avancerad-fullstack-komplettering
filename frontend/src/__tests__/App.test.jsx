import { render, screen } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import App from '../App';

afterEach(() => {
  vi.restoreAllMocks();
});

test('visar meddelandet från API:et', async () => {
  // Mocka fetch så att testet inte behöver ett riktigt API
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    json: () => Promise.resolve({ message: 'API körs' }),
  });

  render(<App />);

  expect(screen.getByText(/Laddar/)).toBeInTheDocument();
  expect(await screen.findByText('API svarar: API körs')).toBeInTheDocument();
});

test('visar felmeddelande om API-anropet misslyckas', async () => {
  vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Nätverksfel'));

  render(<App />);

  expect(await screen.findByText('Fel: Nätverksfel')).toBeInTheDocument();
});
