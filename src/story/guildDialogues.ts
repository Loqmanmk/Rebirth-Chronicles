import { vote } from '../guilds/destiny';
import { GUILDS, GUILD_BY_ID, nextRankXp, playerGuild, rankName, type GuildDef } from '../guilds/guilds';
import { MISSIONS, activeMission, startMission } from '../guilds/missions';
import type { Choice, Conversation } from './dialogue';
import type { Memory } from './memory';

/** Conversations of chapter 3: the Oracle, the seven guild envoys, the boards of the Guild Quarter. */

// --------------------------------------------------------------- Oracle

const oracle: Conversation = {
  npc: 'oracle',
  name: 'The Oracle',
  start: (m) => {
    if (m.has('destinyGuild')) return 'after';
    if (m.has('strengthDone')) return 'mind';
    if (m.has('trialStarted')) return 'strengthAgain';
    return 'intro';
  },
  nodes: {
    intro: {
      text: 'Child of two worlds. Yes... I can see the other life behind your eyes. Do not be afraid. I keep many secrets.',
      next: 'intro2',
    },
    intro2: {
      text: 'Every young soul of Lunaris passes through this hall. Seven guilds wait for the answer of the flames.',
      next: 'intro3',
    },
    intro3: {
      text: 'Three trials: Strength, Mind and Heart. First, Strength. Show me how you fight.',
      choices: [
        {
          text: 'I am ready.',
          run: (m, api) => {
            m.set('trialStarted');
            api.event('trial-strength');
          },
        },
        { text: 'Not yet.' },
      ],
    },
    strengthAgain: {
      text: 'The Trial of Strength still waits for you.',
      choices: [
        { text: 'Begin the Trial of Strength.', run: (_m, api) => api.event('trial-strength') },
        { text: 'Not yet.' },
      ],
    },

    // --- Trial of Mind
    mind: {
      text: 'You have strength. Now, the Trial of Mind. Answer with your truth, not with what you think I want.',
      next: 'q1',
    },
    q1: {
      text: 'A locked door stands between you and the cure for a dying village. How do you open it?',
      choices: [
        { text: 'I break it down.', next: 'q2', run: (m) => vote(m, { vanguard: 4 }) },
        { text: 'I find the hidden mechanism.', next: 'q2', run: (m) => vote(m, { shadow: 3, crimson: 1 }) },
        { text: 'I study its runes until it opens.', next: 'q2', run: (m) => vote(m, { arcane: 4 }) },
        { text: "I ask the door's spirit to let me pass.", next: 'q2', run: (m) => vote(m, { spirit: 4 }) },
      ],
    },
    q2: {
      text: 'What is power for?',
      choices: [
        { text: 'To protect those who cannot protect themselves.', next: 'q3', run: (m) => vote(m, { celestial: 3, vanguard: 2 }) },
        { text: 'To understand the world.', next: 'q3', run: (m) => vote(m, { arcane: 4 }) },
        { text: 'To build something that lasts.', next: 'q3', run: (m) => vote(m, { crimson: 4 }) },
        { text: 'To be free of every chain.', next: 'q3', run: (m) => vote(m, { abyssal: 3, shadow: 2 }) },
      ],
    },
    q3: {
      text: 'The world hides a truth. Would you learn it, even if it destroyed you?',
      choices: [
        { text: 'Yes. Always.', next: 'heart', run: (m) => vote(m, { abyssal: 3, arcane: 2 }) },
        { text: 'Only if it helps others.', next: 'heart', run: (m) => vote(m, { celestial: 3, spirit: 1 }) },
        { text: 'Some doors should stay closed.', next: 'heart', run: (m) => vote(m, { spirit: 3, vanguard: 1 }) },
        { text: 'I would rather make my own truth.', next: 'heart', run: (m) => vote(m, { crimson: 2, shadow: 2 }) },
      ],
    },

    // --- Trial of Heart
    heart: {
      text: 'And now, the Trial of Heart.',
      run: (m) => m.set('mindDone'),
      next: 'q4',
    },
    q4: {
      text: 'Your friend is in danger. Saving them means failing your mission. What do you do?',
      choices: [
        { text: 'My friend comes first.', next: 'q5', run: (m) => vote(m, { spirit: 2, celestial: 2 }) },
        { text: 'The mission. Many lives depend on it.', next: 'q5', run: (m) => vote(m, { vanguard: 4 }) },
        { text: 'Both. Whatever it costs me.', next: 'q5', run: (m) => vote(m, { shadow: 2, abyssal: 2 }) },
        { text: 'I build a way to save both.', next: 'q5', run: (m) => vote(m, { crimson: 4 }) },
      ],
    },
    q5: {
      text: 'An enemy lies at your feet and begs for mercy.',
      choices: [
        { text: 'I spare them.', next: 'q6', run: (m) => vote(m, { celestial: 4 }) },
        { text: 'I spare them, and I watch them.', next: 'q6', run: (m) => vote(m, { shadow: 4 }) },
        { text: 'Mercy is for the weak.', next: 'q6', run: (m) => vote(m, { abyssal: 4 }) },
        { text: 'I heal their wounds.', next: 'q6', run: (m) => vote(m, { spirit: 4 }) },
      ],
    },
    q6: {
      text: 'Last question. In your first life... what do you regret the most?',
      choices: [
        { text: 'I never built anything that mattered.', next: 'flames', run: (m) => { vote(m, { crimson: 3 }); m.set('regret', 'built'); } },
        { text: 'I never helped anyone.', next: 'flames', run: (m) => { vote(m, { celestial: 2, vanguard: 2 }); m.set('regret', 'helped'); } },
        { text: 'I never understood why I was there.', next: 'flames', run: (m) => { vote(m, { arcane: 3 }); m.set('regret', 'understood'); } },
        { text: 'I let my life slip away in the dark.', next: 'flames', run: (m) => { vote(m, { abyssal: 2, shadow: 2 }); m.set('regret', 'dark'); } },
      ],
    },
    flames: {
      text: 'It is done. Look at the flames, child of two worlds.',
      run: (m, api) => {
        m.set('heartDone');
        api.event('destiny-result');
      },
    },

    after: {
      text: (m) => {
        const g = GUILD_BY_ID[m.get('destinyGuild') as keyof typeof GUILD_BY_ID];
        return playerGuild(m)
          ? 'The Proving Grounds are open to every guild member. Shall I wake the flames?'
          : `The flame of ${g?.name ?? 'a guild'} burns for you. But destiny is a door, not a chain. Choose.`;
      },
      choices: [
        {
          text: 'Open the Proving Grounds.',
          when: (m) => Boolean(playerGuild(m)),
          run: (_m, api) => api.event('arena'),
        },
        { text: 'Goodbye.' },
      ],
    },
  },
};

// --------------------------------------------------------------- envoys

function makeEnvoy(g: GuildDef): Conversation {
  const t = g.technique;
  return {
    npc: g.envoy,
    name: `${g.envoyName}, ${g.name}`,
    start: (m) => {
      const mine = playerGuild(m);
      if (mine?.id === g.id) return 'member';
      if (!m.has('destinyGuild')) return 'early';
      if (!mine && m.get('destinyGuild') === g.id) return 'invited';
      return 'pitch';
    },
    nodes: {
      early: {
        text: `${g.motto} ...You have not passed the Trial of Destiny yet. The Oracle waits in the great hall.`,
        next: 'pitch',
      },
      invited: {
        text: `The flame chose us! I felt it from here. ${g.motto}`,
        next: 'pitch',
      },
      pitch: {
        text: `${g.name}. ${g.focus}. ${g.pitch}`,
        next: 'offer',
      },
      offer: {
        text: `Join us and you gain: ${g.bonus}. Our technique is ${t.name}: ${t.text}`,
        choices: [
          {
            text: `I will join ${g.name}.`,
            next: 'welcome',
            when: (m) => m.has('destinyGuild') && !playerGuild(m),
            run: (_m, api) => api.event(`join:${g.id}`),
          },
          {
            text: 'I want to leave my guild for yours.',
            next: 'switch',
            when: (m) => {
              const mine = playerGuild(m);
              return Boolean(mine) && mine!.id !== g.id;
            },
          },
          { text: 'Not now.' },
        ],
      },
      switch: {
        text: 'Leaving a guild has a price. You lose your rank, your guild XP and your old technique. Are you sure?',
        choices: [
          { text: 'Yes. I am sure.', next: 'welcome', run: (_m, api) => api.event(`join:${g.id}`) },
          { text: 'No, I will stay where I am.' },
        ],
      },
      welcome: {
        text: `Welcome, Initiate. Press G to use ${t.name}. The mission board stands in front of the Hall of Destiny.`,
      },
      member: {
        text: (m) => {
          const mine = playerGuild(m)!;
          const next = nextRankXp(mine.rank);
          const progress = next === null ? 'the highest rank' : `${mine.xp} / ${next} guild XP`;
          return `${rankName(mine.rank)}! ${progress}. ${g.motto}`;
        },
        choices: [
          { text: 'Tell me about our technique.', next: 'tech' },
          { text: 'What do the ranks give me?', next: 'ranks' },
          { text: 'Goodbye.' },
        ],
      },
      tech: {
        text: `${t.name}: ${t.text} It costs ${t.cost} mana, and it grows stronger with your rank.`,
      },
      ranks: {
        text: `Initiate, Member, Adept, Officer, Champion. Missions raise your rank. At Adept our bonus grows: ${g.bonus3}.`,
      },
    },
  };
}

// --------------------------------------------------------------- boards

const missionChoices: Choice[] = MISSIONS.map((mission) => ({
  text: `${mission.title}: ${mission.short}`,
  next: 'accepted',
  run: (m: Memory) => startMission(m, mission.id),
}));

const board: Conversation = {
  npc: 'board',
  name: 'Mission Board',
  start: (m) => {
    if (!playerGuild(m)) return 'noGuild';
    const active = activeMission(m);
    if (active?.done) return 'turnIn';
    if (active) return 'progress';
    return 'list';
  },
  nodes: {
    noGuild: {
      text: 'GUILD MISSIONS. Members only. (Every notice carries one of seven seals.)',
    },
    list: {
      text: 'Missions for your guild. Take one:',
      // the box shows four choices at most: four missions (step away to cancel)
      choices: missionChoices.slice(0, 4),
    },
    accepted: {
      text: (m) => `Mission taken: ${activeMission(m)?.mission.title}. Come back here when it is done.`,
    },
    progress: {
      text: (m) => {
        const a = activeMission(m)!;
        return `${a.mission.title}: ${a.progress} / ${a.mission.target}. ${a.mission.text}`;
      },
      choices: [
        { text: 'Keep going.' },
        { text: 'Give up this mission.', next: 'abandon' },
      ],
    },
    abandon: {
      text: 'You take the notice down. Your guild will not be pleased, but there are other missions.',
      run: (m) => m.set('mission', false),
    },
    turnIn: {
      // run() happens before the text is written, so the title is kept aside first
      text: (m) => `${m.get('lastMissionTitle')}: done! Your guild seal glows on the notice.`,
      run: (m, api) => {
        const id = m.get('mission');
        m.set('lastMissionTitle', activeMission(m)?.mission.title ?? 'Mission');
        m.set('mission', false);
        m.set('missionsDone', m.num('missionsDone') + 1);
        api.event(`mission-done:${id}`);
      },
    },
  },
};

/** other members of each guild, for the ranking board */
const MEMBERS: Record<string, [string, number][]> = {
  arcane: [['Ondra', 410], ['Tamsin', 255], ['Rook', 140], ['Pell', 75]],
  vanguard: [['Bryn', 460], ['Osric', 300], ['Kael', 160], ['Dima', 90]],
  shadow: [['Vesper', 380], ['"Moth"', 240], ['Ilka', 150], ['Sorrel', 60]],
  spirit: [['Wren', 350], ['Asha', 260], ['Tobias', 130], ['Lune', 80]],
  crimson: [['Garro', 440], ['Hettie', 290], ['Fenn', 170], ['Brask', 70]],
  celestial: [['Seraphine', 420], ['Aldo', 270], ['Mirela', 150], ['Joss', 85]],
  abyssal: [['Morwen', 470], ['Silas', 310], ['"Ash"', 120], ['Nyx', 55]],
};

const ranking: Conversation = {
  npc: 'ranking',
  name: 'Ranking Board',
  start: (m) => (playerGuild(m) ? 'board' : 'all'),
  nodes: {
    all: {
      text: 'SEASON RANKING. Iron Vanguard 4,210 · Crimson Forge 3,980 · Arcane Order 3,750 · Celestial Choir 3,600 · Abyssal Covenant 3,320 · Spirit Keepers 3,100 · Shadow Blades: [ink spilled on purpose]',
    },
    board: {
      text: (m) => {
        const mine = playerGuild(m)!;
        const rows: [string, number][] = [...MEMBERS[mine.id], ['You', mine.xp]];
        rows.sort((a, b) => b[1] - a[1]);
        const list = rows.map(([name, xp], i) => `${i + 1}. ${name} ${xp}`).join('  ·  ');
        return `${GUILD_BY_ID[mine.id].name}, best members: ${list}`;
      },
      next: 'weekly',
    },
    weekly: {
      text: 'Weekly challenge: win the Proving Grounds. Guild members only. Ask the Oracle.',
    },
  },
};

const guard: Conversation = {
  npc: 'guard',
  name: 'City Guard',
  start: (m) => {
    if (m.has('wildlandsOpen')) return 'open';
    return m.has('chapter3Done') ? 'letThrough' : 'closed';
  },
  nodes: {
    letThrough: {
      text: 'A guild member? Then you are exactly who we need. The road wardens have a camp at the Crossroads, south of this gate. Report to Captain Rhea.',
      next: 'letThrough2',
    },
    letThrough2: {
      text: '(He swings the gate open.) Good luck out there. Wolves first, then worse.',
      run: (m, api) => {
        m.set('wildlandsOpen');
        api.event('wildlands-open');
      },
    },
    open: {
      text: 'The gate is open for you. Captain Rhea is at the Crossroads, to the south.',
    },
    closed: {
      text: 'The Wildlands road is closed. Monsters on every path since the tremors began. When the guilds clear the roads, we open the gate.',
    },
  },
};

const envoys: Record<string, Conversation> = {};
for (const g of GUILDS) envoys[g.envoy] = makeEnvoy(g);

export const GUILD_CONVERSATIONS: Record<string, Conversation> = {
  oracle,
  board,
  ranking,
  guard,
  ...envoys,
};


