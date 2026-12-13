import {renderToStaticMarkup as render} from 'react-dom/server'
import assert from 'node:assert/strict'
import {localGame,fresh} from './game/lib/rules'
import Play from './game/app/page'
import {Seats} from './game/app/Seats'
import {Guests} from './game/app/Club'
import {Snake,Results} from './game/app/Extras'
import Board from './game/app/Board'
import {Modes,Room} from './game/app/Festival'
assert.match(render(<Play/>),/BOARD GAME CLUB/)
assert.match(render(<Modes/>),/Play with Friends/)
for(const kind of ['snake','ludo'])for(const n of [2,3,4]){
 const setup=render(<Guests kind={kind} n={n}/>)
 assert.equal((setup.match(/aria-label="Guest /g)||[]).length,n)
 const g=localGame(Array.from({length:n},(_,color)=>({color,skin:color,name:'P'+color})),kind,1000)
 const seats=render(<><Seats side="top" g={g} now={1000}/><Seats side="bottom" g={g} now={1000}/></>)
 assert.equal((seats.match(/Roll dice/g)||[]).length,1)
 assert.equal((seats.match(/Dice locked/g)||[]).length,n-1)
 const board=render(kind==='ludo'?<Board g={g}/>:<Snake g={g}/>)
 assert.equal((board.match(/class="pawn /g)||[]).length,kind==='ludo'?n*4:n)
 const waiting={...fresh('friends',n,'id',0,{},kind),me:0,room:'ABCDEF'}
 assert.match(render(<Room game={waiting}/>),/ABCDEF/)
 g.ranks=g.p.map((_,i)=>i);g.phase='win'
 assert.match(render(<Results g={g}/>),/P0 wins/)
}
console.log('Offline assets, splash, lobby, seats, dice, both boards and results (2/3/4) rendered')
