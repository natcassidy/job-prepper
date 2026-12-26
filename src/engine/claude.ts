import type { Show, Ticket } from './contract';
import { fact } from './learn';
import { opening, type Run } from './run';

/**
 * What “Copy for Claude” copies: only what the learner has heard, seen and marked. It never holds
 * the cause, or anything they haven't found.
 */
export function forClaude(ticket: Ticket, run: Run, question: string): string {
  const heard = run.log.flatMap(({ event, reply }) =>
    event.do === 'ask' && reply.is === 'answered'
      ? [`- ${ticket.questions.find(({ id }) => id === event.question)?.text} ${reply.says}`]
      : [],
  );
  const notes = run.notes.map((each) => `- ${fact(ticket, each.fact).note}`);
  const steps = ticket.steps.map(
    ({ id, label, term }) => `- ${label} (${term}): ${run.marks[id] ?? 'not marked yet'}`,
  );
  const shown = run.log.findLast((entry) => entry.shown.length > 0)?.shown.at(-1);

  const parts: [string, string][] = [
    [
      '',
      'I’m practising IT support on a made-up ticket. Please answer my question in plain words. I’m a software developer, new to this side of things. Don’t tell me what you think the cause is: I want to work that out.',
    ],
    ['The caller said', [`“${opening(ticket, run)}”`, ...heard].join('\n')],
    ['What has to work, and what I’ve marked so far', steps.join('\n')],
    ['My notes so far', notes.join('\n') || 'None yet.'],
  ];
  if (shown) {
    const { action } = shown;
    const typed =
      action.do === 'run'
        ? `On ${run.world.machines?.[action.on]?.label}:\nPS> ${action.command}\n`
        : '';
    parts.push(['The last thing I looked at', typed + words(shown.show)]);
  }
  parts.push([
    'My question',
    question.trim() || 'Why does that check matter, and how do I read what it shows?',
  ]);
  return parts.map(([title, text]) => (title ? `${title}:\n${text}` : text)).join('\n\n');
}

function words(show: Show): string {
  switch (show.as) {
    case 'terminal':
      return show.text.trim();
    case 'browser':
      return [show.address, show.title, ...show.lines, show.code].filter(Boolean).join('\n');
    case 'document':
      return [show.title, ...show.rows.map(([label, value]) => `${label}: ${value}`)].join('\n');
    case 'log':
      return [
        show.title,
        ...show.events.map(({ at, id, says, rows }) =>
          [`${at}, event ${id}: ${says}`, ...rows.map((row) => `  ${row.join(': ')}`)].join('\n'),
        ),
      ].join('\n');
    case 'amounts':
      return [
        show.title,
        show.about,
        ...show.rows.map(
          ({ name, says, detail }) => `${name}: ${says}${detail ? `. ${detail}` : ''}`,
        ),
      ]
        .filter(Boolean)
        .join('\n');
    case 'certificate':
      return [
        'The certificate a server shows, opened on this computer',
        show.warning,
        `Issued to ${show.issuedTo}. The computer asked for ${show.asked}`,
        `Issued by ${show.issuedBy}. ${show.trust}`,
        `Valid from ${show.validFrom} to ${show.validTo}. Today is ${show.today}`,
      ]
        .filter(Boolean)
        .join('\n');
  }
}
