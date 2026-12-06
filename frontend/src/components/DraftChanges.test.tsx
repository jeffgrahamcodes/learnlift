import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import DraftChanges from './DraftChanges';

function changes(before: string, after: string) {
  const { container } = render(<DraftChanges before={before} after={after} beforeNumber={1} />);
  return container.querySelector('[data-testid="changes"]') as HTMLElement;
}

describe('DraftChanges', () => {
  it('marks additions and removals with screen-reader text', () => {
    const view = changes('The wind was loud.', 'The howling wind was loud.');
    const ins = view.querySelector('ins')!;
    expect(ins).toHaveTextContent('added: howling');
    expect(ins.querySelector('.sr-only')).toHaveTextContent('added:');

    const removed = changes('We ran up the hill fast.', 'We ran up fast.');
    const del = removed.querySelector('del')!;
    expect(del.querySelector('.sr-only')).toHaveTextContent('removed:');
    expect(del.textContent).toContain('the hill');
  });

  it('shows the key sentence above', () => {
    render(<DraftChanges before="a" after="b" beforeNumber={2} />);
    expect(
      screen.getByText(
        'Changes since Draft 2: added words are highlighted and underlined, and removed words are crossed out.',
      ),
    ).toBeInTheDocument();
  });

  it('ignores changes that are only whitespace', () => {
    const view = changes('The dog  ran.', 'The dog ran.');
    expect(view.querySelector('ins')).toBeNull();
    expect(view.querySelector('del')).toBeNull();
    expect(view.textContent).toBe('The dog ran.');
  });

  it('keeps line breaks', () => {
    const view = changes('One line.\nTwo lines.', 'One line.\nTwo lines here.');
    expect(view).toHaveClass('writing-text');
    expect(view.textContent).toContain('\n');
  });

  it('puts a gap between a removal and the addition right after it', () => {
    const view = changes('It was really cold and the ice', 'The air hurt my teeth, and the ice');
    const ins = Array.from(view.querySelectorAll('ins'));
    const afterRemoval = ins.filter((el) => el.previousElementSibling?.tagName === 'DEL' && el.previousSibling === el.previousElementSibling);
    expect(afterRemoval.length).toBeGreaterThan(0);
    afterRemoval.forEach((el) => expect(el).toHaveClass('after-del'));
    // An addition that doesn't follow a removal gets no gap
    const plain = changes('The wind was loud.', 'The howling wind was loud.');
    expect(plain.querySelector('ins')).not.toHaveClass('after-del');
  });
});

describe('DraftChanges spacing', () => {
  it('keeps spaces outside the marks and the text the same as the new draft', () => {
    const { container } = render(
      <DraftChanges before="Then we heard a loud crack." after="Then we heard a crack so loud." beforeNumber={1} />,
    );
    container.querySelectorAll('ins, del').forEach((el) => {
      const words = el.textContent!.replace(/^(added|removed): /, '');
      expect(words).toBe(words.trim());
    });
    const shown = Array.from(container.querySelector('[data-testid="changes"]')!.childNodes)
      .filter((n) => n.nodeName !== 'DEL')
      .map((n) => (n.nodeName === 'INS' ? n.textContent!.replace('added: ', '') : n.textContent))
      .join('');
    expect(shown.replace(/\s+/g, ' ')).toBe('Then we heard a crack so loud.');
  });
});
