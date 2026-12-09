import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
const mocks = vi.hoisted(() => ({ write: vi.fn(), product: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (table: string) => {
  if (table === 'products') return { select: () => ({ eq: () => ({ limit: () => ({ maybeSingle: mocks.product }) }) }) };
  mocks.write(table); throw new Error('Unexpected write');
} } }));
vi.mock('@/lib/systemEventService', () => ({ logSystemEvent: vi.fn() }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
import EditableItemRow from '@/components/admin/EditableItemRow';
afterEach(() => { cleanup(); vi.clearAllMocks(); });
it('keeps a legacy three-sticker order at 47 GEL when saving unchanged quantity', async () => {
  mocks.product.mockResolvedValue({ data: { price: 24 } });
  render(<EditableItemRow item={{ id: 'old-item', title: 'Sticker', sku: 'stikeri', quantity: 3, unit_price: 15.67, line_total: 47, image_url: '' }} orderId="old-order" actor="staff" canEdit onUpdated={vi.fn()} />);
  await waitFor(() => expect(mocks.product).toHaveBeenCalled());
  fireEvent.click(screen.getByRole('button', { name: 'Edit quantity' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save quantity' }));
  expect(mocks.write).not.toHaveBeenCalled();
  expect(screen.getByText('47.0 ₾')).toBeInTheDocument();
});
