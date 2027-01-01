// Keep preferences in memory during this preview. Never persist a credential or private task information.
const values=new Map();
export const storage={get:k=>values.get(k)??null,set:(k,v)=>values.set(k,v),remove:k=>values.delete(k)};
