// Logical seats and moves never change. Corner 3 is the lower left.
export function perspective(game){
 const online=game.mode==='friends'||game.mode==='world'
 const turns=online?(3-game.p[game.me].color):0
 const corner=color=>(color+turns)%4
 const at=index=>(index+4-turns)%4
 /** @param {[number, number]} xy @returns {[number, number]} */
 function point([x,y]){
  for(let i=0;i<turns;i++)[x,y]=[14-y,x]
  return [x,y]
 }
 return {turns,corner,point,top:[at(0),at(1)],bottom:[at(3),at(2)]}
}
