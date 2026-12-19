import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { DurationControl } from '@/components/DurationControl';

afterEach(cleanup);
function Control({ initial = 180 }: { initial?: number }) {
 const [duration, setDuration] = useState(initial);
 return <DurationControl duration={duration} disabled={false} onChange={setDuration} />;
}
it('changes song duration with the time field and ten-second buttons', () => {
 render(<Control />);
 const field = screen.getByRole('textbox', { name: 'Speelduur (minuten:seconden)' });
 fireEvent.change(field, { target: { value: '3:30' } });
 fireEvent.blur(field);
 expect(field).toHaveValue('3:30');
 fireEvent.click(screen.getByRole('button', { name: 'Speelduur verlengen' }));
 expect(field).toHaveValue('3:40');
 fireEvent.click(screen.getByRole('button', { name: 'Speelduur verkorten' }));
 expect(field).toHaveValue('3:30');
});
it('allows partial typing without replacing the last valid duration', () => {
 render(<Control />);
 const field = screen.getByRole('textbox', { name: 'Speelduur (minuten:seconden)' });
 fireEvent.change(field, { target: { value: '4:' } });
 expect(field).toHaveValue('4:');
 fireEvent.blur(field);
 expect(field).toHaveValue('3:00');
});
it('keeps the plus and minus buttons within the stored duration limits', () => {
 const { unmount } = render(<Control initial={15} />);
 fireEvent.click(screen.getByRole('button', { name: 'Speelduur verkorten' }));
 expect(screen.getByRole('textbox')).toHaveValue('0:10');
 expect(screen.getByRole('button', { name: 'Speelduur verkorten' })).toBeDisabled();
 unmount();
 render(<Control initial={3595} />);
 fireEvent.click(screen.getByRole('button', { name: 'Speelduur verlengen' }));
 expect(screen.getByRole('textbox')).toHaveValue('60:00');
 expect(screen.getByRole('button', { name: 'Speelduur verlengen' })).toBeDisabled();
});