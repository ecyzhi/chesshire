/**
 * What the openings are about, in our own words. An entry covers every branch below its
 * name that has no entry of its own, so the list only needs the openings worth a page.
 */
export interface About {
  name: string;
  /** The idea of the opening. */
  idea: string;
  /** What each side is trying to do. */
  white: string;
  black: string;
}

const ENTRIES: [name: string, idea: string, white: string, black: string][] = [
  // 1. e4
  ["King's Pawn Game", 'The most popular way to start. The pawn takes space in the center and lets the bishop and queen out, so games often open up early.', 'Bring the knight to f3 and a bishop out, then castle.', 'Challenge the center, with a pawn on e5 or by attacking e4 from the side.'],
  ["King's Knight Opening", 'White attacks the pawn on e5 while bringing out a knight. Black has to decide how to protect it, and that choice names the opening.', 'Add a bishop, castle early, and push d4 when it is well prepared.', 'Protect e5 with the knight on c6, or strike back at e4 with the knight on f6.'],
  ['Italian Game', 'White points a bishop at f7, the square next to the king that only the king protects. Both sides get natural moves, which makes this a good first opening.', 'Castle, play c3, and push d4 to take over the center.', 'Bring out the bishop and knight, castle, and keep the pawn on e5 firm.'],
  ['Italian Game: Giuoco Piano', 'The name is Italian for "quiet game". Both bishops aim at the weak square beside the enemy king.', 'Play c3 and then d4 or the slower d3, and castle.', 'Attack e4 with the knight, castle, and look for a chance to play d5.'],
  ['Italian Game: Evans Gambit', 'White gives up the b-pawn to win time. When Black takes it, c3 hits the bishop and helps White build a big center.', 'Play c3 and d4 fast, and attack before Black has castled.', 'Take the pawn, castle soon, and give the pawn back if the attack gets strong.'],
  ['Italian Game: Two Knights Defense', 'Black attacks e4 at once instead of copying the bishop. If White goes for f7 with the knight on g5, the game gets sharp very early.', 'Protect e4 with d3 for a calm game, or play the knight to g5 to attack f7.', 'After the knight goes to g5, block the bishop with a pawn on d5.'],
  ['Ruy Lopez', 'White puts pressure on the knight that protects e5. It is one of the oldest and most studied openings, also called the Spanish Game.', 'Castle, play c3 and d4, and keep the pressure on for a long time.', 'Chase the bishop with a6 and b5, castle, and hold on to e5.'],
  ['Ruy Lopez: Morphy Defense', 'The pawn on a6 asks the bishop to choose: take the knight or step back. Most Ruy Lopez games go this way.', 'Step back to a4 and castle.', 'Bring out the king-side pieces, and use b5 to push the bishop away when needed.'],
  ['Ruy Lopez: Berlin Defense', 'Black attacks e4 straight away. It is very solid, and the queens often come off early.', 'Castle and win the e4 pawn back with the rook, or play the quieter d3.', 'Trade pieces and rely on a position with few weak spots.'],
  ['Scotch Game', 'White opens the center on move three. Pieces get room early, and there is less to memorize than in the Ruy Lopez.', 'Use the open lines and the strong knight on d4.', 'Attack the knight on d4 and the pawn on e4 with your own pieces.'],
  ['Four Knights Game', 'All four knights come out first. It is steady and balanced, and it follows the basic rules of a good opening.', 'Bring a bishop to b5 or push d4.', 'Copy the good moves for a while, but stop before copying gets you into trouble.'],
  ['Three Knights Opening', 'White brings out both knights early. It often turns into the Four Knights Game.', 'Keep developing, and push d4 when you can.', 'Bring out the last knight, or put a bishop on b4 to press on c3.'],
  ["Petrov's Defense", 'Instead of protecting e5, Black attacks e4 in return. It has a name for being solid and hard to beat.', 'Take on e5, step back when chased, and use the small lead in moves.', 'After White takes on e5, chase the knight with d6 before you take on e4.'],
  ['Philidor Defense', 'Black protects e5 with a pawn. It is sturdy, but it shuts in the bishop on f8.', 'Push d4 and enjoy having more space.', 'Finish bringing pieces out behind the pawns, then look for a way to free them.'],
  ["King's Gambit", 'White offers the f-pawn to pull Black away from the center and open a line toward f7. It is an old, daring opening that also weakens the white king.', 'Get the knight to f3, play d4, and attack along the f-file.', 'Take the pawn and hold it for a while, or hit back in the center with d5.'],
  ['Vienna Game', 'White brings the queen-side knight out first, which keeps the f-pawn free to move. It can become a calm game or a sharp one.', 'Play f4 for an attack, or a bishop to c4 for a quiet game.', 'Attack e4 with a knight, and answer f4 with d5.'],
  ['Vienna Gambit', 'White adds f4 to the Vienna, much like a King\'s Gambit with an extra knight out.', 'Open the f-file and attack the king.', 'Hit back in the center with d5 rather than taking on f4.'],
  ["Bishop's Opening", 'The bishop aims at f7 before the knight comes out. It often turns into the Italian Game by another route.', 'Play d3 and the knight to f3, then castle.', 'Attack e4 with the knight and prepare d5.'],
  ['Center Game', 'White opens the center at once and takes back with the queen. The queen is out early, so Black can chase it.', 'Tuck the queen away and castle on the queen side.', 'Attack the queen with the knight on c6 and gain time.'],
  ['Danish Gambit', 'White gives up one or two pawns so that both bishops point at the black king.', 'Bring everything out fast and attack.', 'Give a pawn back with d5 to slow the attack down.'],
  ['Ponziani Opening', 'White prepares d4 with c3. It is an old opening with a few traps, but c3 takes the best square from the knight.', 'Build a center with d4.', 'Strike quickly with d5, or attack e4 with the knight.'],
  ['Latvian Gambit', 'Black answers with a bold pawn push that weakens the black king. It is risky, and careful play favors White.', 'Take on e5 with the knight and stay calm.', 'Look for a fast attack before White gets settled.'],
  ['Elephant Gambit', 'Black offers a center pawn on move two. It surprises people, but White should keep the extra pawn.', 'Take a pawn and develop safely.', 'Use the open lines to make threats quickly.'],
  ['Sicilian Defense', 'Black fights for the center from the side, so the two sides get different kinds of positions. It is the most popular way to play for a win against e4.', 'Open the center with d4 and attack the king.', 'Use the half-open c-file and push back on the queen side.'],
  ['Sicilian Defense: Najdorf Variation', 'The small move a6 keeps white pieces off b5 and prepares b5. It is one of the sharpest and most studied lines in chess.', 'Attack on the king side, often after castling on the other side.', 'Push b5, press on the c-file, and time e5 or e6 well.'],
  ['Sicilian Defense: Dragon Variation', 'Black puts the bishop on g7, where it looks across the whole board. White often castles on the other side, and both attack.', 'Push the h-pawn and try to trade off the bishop on g7.', 'Press down the c-file and keep the bishop on g7 alive.'],
  ['Sicilian Defense: Alapin Variation', 'White plays c3 so that a pawn can take back on d4. It avoids most of the sharp lines.', 'Build a center with d4.', 'Hit the center at once with d5 or the knight on f6.'],
  ['Sicilian Defense: Closed', 'White keeps the center shut and builds up slowly on the king side.', 'Put the bishop on g2 and push f4 when ready.', 'Gain space on the queen side with b5.'],
  ['Sicilian Defense: Smith-Morra Gambit', 'White gives up a pawn for open lines and quick development.', 'Get the rooks to c1 and d1 and attack early.', 'Bring your pieces out safely, because the extra pawn counts later.'],
  ['French Defense', 'Black builds a solid pawn wall and challenges e4 with d5. The price is a bishop on c8 that is stuck behind its own pawns.', 'Take space, often with e5, and attack on the king side.', 'Attack the white center with c5, and find work for the bishop on c8.'],
  ['French Defense: Advance Variation', 'White pushes to e5 and gains space. The pawns lock together, so both sides know where to play.', 'Protect d4 and use the space on the king side.', 'Attack the base at d4 with c5, the knight on c6 and the queen on b6.'],
  ['French Defense: Exchange Variation', 'The center pawns come off and the position is even. Black\'s bishop on c8 is no longer stuck.', 'Develop quickly and use the open e-file.', 'Develop freely, and do not simply copy every move.'],
  ['French Defense: Winawer Variation', 'Black pins the knight on c3 with the bishop, which puts pressure on e4. It leads to uneven, difficult positions.', 'Gain space with e5 and use the dark squares after the bishop is traded.', 'Damage the white pawns on the queen side and attack with c5.'],
  ['Caro-Kann Defense', 'Black prepares d5 with the c-pawn. It is as solid as the French, but the bishop on c8 can still get out.', 'Take space with e5, or develop freely after a trade on e4.', 'Bring the bishop on c8 out before playing e6.'],
  ['Caro-Kann Defense: Advance Variation', 'White gains space with e5. Black can answer by bringing the bishop to f5 first.', 'Use the extra space, and chase the bishop if it helps you.', 'Get the bishop out, play e6, and then attack with c5.'],
  ['Scandinavian Defense', 'Black challenges e4 on move one. If the queen takes back on d5, White can chase it and gain time.', 'Take the pawn and bring the knight to c3 to hit the queen.', 'Move the queen to safety, then set up a solid position with c6 and e6.'],
  ['Alekhine Defense', 'Black invites the white pawns to chase the knight, hoping they become too stretched to protect.', 'Take the space, but do not push further than you can protect.', 'Attack the big center with d6 and pieces.'],
  ['Pirc Defense', 'Black lets White have the center and plans to attack it later. The bishop goes to g7.', 'Build a strong center and attack before Black hits back.', 'Castle, then challenge the center with e5 or c5.'],
  ['Modern Defense', 'Black puts the bishop on g7 first and lets White take the center. It is flexible, but it gives White a lot of room.', 'Take the center and develop simply.', 'Attack the center with c5, or with d6 and e5.'],
  ['Nimzowitsch Defense', 'Black answers e4 with a knight, which is unusual. The game can head in many directions.', 'Take the center with d4.', 'Challenge the center soon with d5 or e5.'],
  ['Owen Defense', 'Black aims a bishop at e4 from b7. White gets the center, so it needs care.', 'Build the center and protect e4.', 'Press on e4 with the bishop and the knight.'],
  // 1. d4
  ["Queen's Pawn Game", 'The other main way to start. The queen already protects this pawn, so the center is steady and games often build up more slowly than after e4.', 'Support the center with c4, or bring the bishop to f4 for a simple setup.', 'Stop a second center pawn on e4, with a pawn on d5 or a knight on f6.'],
  ["Queen's Pawn Game: London System", 'White brings the bishop to f4 and uses the same solid setup against almost anything. That makes it easy to learn.', 'Play e3 and c3, get the knights out, and castle.', 'Challenge with c5, and press on b2 with the queen.'],
  ["Queen's Gambit", 'White offers the c-pawn to pull Black away from the center. It is not a real sacrifice, because White can usually win the pawn back.', 'Trade the c-pawn for a center pawn and open the c-file.', 'Hold the center with e6 or c6, or take the pawn and give it back later.'],
  ["Queen's Gambit Declined", 'Black protects d5 with a pawn and keeps a firm hold on the center. It is one of the most trusted answers.', 'Press on d5 with the knight on c3 and the bishop on g5.', 'Castle, then free your game with c5 or by taking on c4. The bishop on c8 needs help to get out.'],
  ["Queen's Gambit Accepted", 'Black takes the pawn. Holding on to it is hard, so Black uses the time to develop instead.', 'Win the pawn back with the bishop and take the center.', 'Let the pawn go, and hit the center with c5.'],
  ['Slav Defense', 'Black protects d5 with the c-pawn, so the bishop on c8 stays free.', 'Press on d5 and take the center when Black takes on c4.', 'Bring the bishop to f5 or g4, then play e6.'],
  ['Semi-Slav Defense', 'Black protects d5 with two pawns. It is very solid, and it can turn sharp when Black takes on c4.', 'Prepare e4 to open the center.', 'Take on c4 at a good moment and gain space with b5.'],
  ['Tarrasch Defense', 'Black fights for the center at once and accepts a lone pawn on d5 in return for active pieces.', 'Put a bishop on g2 and attack the lone pawn.', 'Use the free lines, and attack before the pawn becomes weak.'],
  ['Indian Defense', 'Black stops e4 with a knight and keeps the pawns flexible. Many famous openings begin here.', 'Take space with c4, or choose a quiet setup with the knight on f3.', 'Pick a plan: a bishop on g7, or e6 with a bishop on b4.'],
  ["King's Indian Defense", 'Black lets White build a large center, castles, and then attacks it. It leads to exciting games with attacks on opposite sides.', 'Use the space and push on the queen side with c5.', 'Play e5, then push f5 toward the white king.'],
  ['Grünfeld Defense', 'Black gives White a big center on purpose, then attacks it with the pieces.', 'Keep the center standing and push it forward.', 'Aim everything at d4: the bishop on g7, c5 and the knight on c6.'],
  ['Nimzo-Indian Defense', 'Black pins the knight on c3, which stops White from playing e4. It is one of the most respected answers to d4.', 'Keep both bishops if you can, and prepare e4.', 'Trade on c3 to leave White with doubled pawns, then attack them.'],
  ["Queen's Indian Defense", 'Black controls e4 from a distance with a bishop on b7. It is calm and solid.', 'Put a bishop on g2 to oppose the one on b7.', 'Keep an eye on e4, castle, and strike with c5 or d5.'],
  ['Bogo-Indian Defense', 'Black gives an early check with the bishop to trade pieces and castle quickly.', 'Block the check and use your small edge in space.', 'Trade a piece or two and set up solid pawns.'],
  ['Catalan Opening', 'White mixes the Queen\'s Gambit with a bishop on g2, which presses on the center and the queen side for a long time.', 'Castle, then win back the c-pawn if it was taken.', 'Take on c4 and gain time, or hold d5 firmly.'],
  ['Benoni Defense', 'Black attacks d4 from the side. When White pushes past to d5, both sides get uneven pawns and clear plans.', 'Use the space and prepare e5.', 'Use the open e-file and push b5 on the queen side.'],
  ['Benko Gambit', 'Black gives up a pawn to open lines for the rooks on the queen side. The pressure lasts into the endgame.', 'Take the pawn, develop safely, and castle.', 'Put the rooks on the a-file and b-file and the bishop on g7.'],
  ['Dutch Defense', 'Black fights for e4 with the f-pawn. It is ambitious, but it loosens the squares around the king.', 'Put a bishop on g2 and prepare e4.', 'Castle and attack on the king side.'],
  ['Trompowsky Attack', 'White brings the bishop out on move two to trouble the knight on f6 and avoid the usual lines.', 'Take the knight to double the black pawns, or keep the pressure on.', 'Jump to e4 with the knight, or play e6 and stay solid.'],
  ['Blackmar-Diemer Gambit', 'White gives up a pawn for open lines and a quick attack.', 'Develop fast and aim at the king.', 'Take the pawn, develop, and trade pieces to calm things down.'],
  ['Englund Gambit', 'Black offers a pawn on move one and hopes for a trap. White does well with careful play.', 'Take the pawn, develop, and watch for the queen check on b4.', 'Win the pawn back and set problems early.'],
  // Other first moves
  ['English Opening', 'White controls d5 from the side and keeps the center pawns back. It can turn into many other openings.', 'Put a bishop on g2 and press on d5.', 'Take the center with e5, or copy with c5.'],
  ['Zukertort Opening', 'White brings a knight out first and gives nothing away. It often turns into a d4 or c4 opening.', 'Choose your pawn setup once you see what Black does.', 'Take a share of the center with d5 or a knight on f6.'],
  ['Réti Opening', 'White attacks the pawn on d5 from the side and leaves the center for later.', 'Put a bishop on g2 and press on d5.', 'Hold d5 with e6 or c6, or push it to d4 to gain space.'],
  ["King's Indian Attack", 'White uses one setup against almost anything: knight on f3, bishop on g2, castle, then e4.', 'Finish the setup, then push e4 and attack on the king side.', 'Take the center and gain space on the queen side.'],
  ['Bird Opening', 'White controls e5 with the f-pawn. It also loosens the white king a little.', 'Put a knight on f3 and prepare an attack on the king side.', 'Take the center with d5 and watch the lines near the white king.'],
  ['Nimzo-Larsen Attack', 'White aims a bishop from b2 down the long line toward the center.', 'Press on e5 with the bishop and a knight.', 'Take the center with e5 and protect it well.'],
  ['Polish Opening', 'White takes space on the queen side with the b-pawn. It is also called the Orangutan.', 'Put the bishop on b2 and use the space.', 'Take the center with e5 or d5.'],
  ['Van Geet Opening', 'White starts with a knight that blocks the c-pawn. It is rare but playable.', 'Follow with e4 or d4 and develop.', 'Take the center with d5.'],
  ['Hungarian Opening', 'White prepares a bishop on g2 before anything else. It often turns into a quieter opening.', 'Put the bishop on g2, castle, then choose a center.', 'Take the center with d5 or e5.'],
  ['Grob Opening', 'White pushes the g-pawn two squares, which weakens the king side. It relies on surprise.', 'Put a bishop on g2 and press on d5.', 'Take the center with d5 and use the weak squares near the king.'],
];

const RARE: About = {
  name: 'A rare opening',
  idea: 'This is a rare way to start, so the names matter less here. The basics still work: take space in the center, bring out knights and bishops, and castle.',
  white: 'Get a pawn to e4 or d4 when you can.',
  black: 'Use any slow move by White to take the center yourself.',
};

const ABOUT = new Map(ENTRIES.map(([name, idea, white, black]) => [name, { name, idea, white, black }]));
export const ABOUT_NAMES = [...ABOUT.keys()];

/**
 * The closest entry for a game.
 * @param names The openings the game went through, first to last.
 */
export function aboutOpening(names: readonly string[]): About | null {
  if (!names.length) return null;
  for (const name of [...names].reverse()) {
    // "Vienna Gambit" also covers "Vienna Gambit, with Max Lange Defense", but not "Vienna Gambits".
    const covering = ABOUT_NAMES.filter((n) => name === n || (name.startsWith(n) && /[ :,]/.test(name[n.length])));
    if (covering.length) return ABOUT.get(covering.reduce((a, b) => (b.length > a.length ? b : a)))!;
  }
  return RARE;
}
