import React, { useState } from 'react';
import { test, expect } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { TopbarSlotContext, TopbarSlot, PeriodNav } from './TopbarPeriod.jsx';

test('il periodo compare nella barra, fuori dalla schermata, e Oggi è spento su quello corrente', () => {
  function Shell() {
    const [slot, setSlot] = useState(null);
    const [offset, setOffset] = useState(0);
    return (
      <TopbarSlotContext.Provider value={slot}>
        <header ref={setSlot} />
        <main><TopbarSlot><PeriodNav label={`periodo ${offset}`} offset={offset} setOffset={setOffset} /></TopbarSlot></main>
      </TopbarSlotContext.Provider>
    );
  }
  const { container, getByRole, getByText } = render(<Shell />);
  expect(container.querySelector('header')).toHaveTextContent('periodo 0');
  expect(container.querySelector('main')).toBeEmptyDOMElement();
  expect(getByText('Oggi')).toBeDisabled();

  fireEvent.click(getByRole('button', { name: 'Periodo precedente' }));
  expect(getByText('periodo -1')).toBeInTheDocument();
  fireEvent.click(getByText('Oggi'));
  fireEvent.click(getByRole('button', { name: 'Periodo successivo' }));
  expect(getByText('periodo 1')).toBeInTheDocument();
});
