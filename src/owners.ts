export const splitOwners=(value:string)=>[...new Set(value.split(/[,，、;；/]+/).map(name=>name.trim()).filter(Boolean))];
