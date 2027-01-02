// Shortcuts only. The chat input accepts any text and emoji.
export const reactions=['❤️','👏','😂','😮','🔥','😢'];
export const viewerLimit=20;
export const watching=room=>room?.viewers?.some(v=>v.id===room.me)??false;
export const waitingPosition=room=>(room?.queue||[]).indexOf(room?.me)+1;

// Reactions on one message are distinct from floating board reactions.
export const messageReactions=[
 ['👍','Thích'],['❤️','Yêu'],['😂','Haha'],['😮','Wow'],['😢','Buồn'],['😡','Giận']
];
