function diff(a,b){a=a.split('\n');b=b.split('\n');if(a.length*b.length>1e6)return b.map(l=>[' ',l]);const t=Array.from({length:a.length+1},()=>Array(b.length+1).fill(0));for(let i=a.length;i--;)for(let j=b.length;j--;)t[i][j]=a[i]===b[j]?t[i+1][j+1]+1:Math.max(t[i+1][j],t[i][j+1]);const r=[];let i=0,j=0;while(i<a.length||j<b.length){if(i<a.length&&a[i]===b[j]){r.push([' ',a[i++]]);j++}else if(j<b.length&&(i>=a.length||t[i][j+1]>=t[i+1][j]))r.push(['+',b[j++]]);else r.push(['-',a[i++]])}return r}

export {diff};
