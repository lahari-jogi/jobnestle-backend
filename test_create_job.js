const fetch = require('node-fetch');

async function run() {
  try {
    // register admin
    let res = await fetch('http://localhost:5000/api/users/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'Script Admin', email: 'scriptadmin@example.com', password: 'Pass1234', role: 'Admin' }),
    });
    const reg = await res.json();
    console.log('register:', reg);

    // login
    res = await fetch('http://localhost:5000/api/users/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'scriptadmin@example.com', password: 'Pass1234' }),
    });
    const login = await res.json();
    console.log('login:', login);
    const token = login.token;

    // create job
    res = await fetch('http://localhost:5000/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ title: 'Scripted Job', company: 'ScriptCo', location: 'Remote', description: 'Created from script' }),
    });
    const job = await res.json();
    console.log('created job:', job);

    // fetch jobs
    res = await fetch('http://localhost:5000/api/jobs');
    const jobs = await res.json();
    console.log('jobs count:', jobs.length);
  } catch (err) {
    console.error(err);
  }
}

run();
