window.codingLabChallenges=[
 {title:'A friendly greeting',prompt:'Ask for a name using input(), then print a friendly greeting containing that name. Put a name in Program inputs before you run.'},
 {title:'Count with confidence',prompt:'Use a for loop to print the numbers 1 to 5, one number on each line.'},
 {title:'Build a tiny calculator',prompt:'Store two numbers in variables. Print their sum, difference and product with clear labels.'},
 {title:'Make a decision',prompt:'Store a score in a variable. If it is at least 5, print "Well done!". Otherwise print "Keep practising!". Test both branches.'},
 {title:'Explore a list',prompt:'Create a list containing three favourite fruits. Use a loop to print each fruit on a new line.'},
 {title:'Times table explorer',prompt:'Choose a number and use a loop to print its multiplication table from 1 to 10.'},
 {title:'Find the total',prompt:'Use a loop and a total variable to add the numbers from 1 to 10. Print the final total.'}
];
window.codingLabDay=()=>{const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return Math.floor(Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day))/86400000)};
