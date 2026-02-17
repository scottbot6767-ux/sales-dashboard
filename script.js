// Google Sheet Config
const SHEET_ID = '1mv6WnV4tRefxF6el3-p8hsS0lFsnS1Ah5QeEQqk9UgY';
const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=0`;

// Chart instances
let setsChart, dialsChart;

// Animate number counting
function animateValue(element, start, end, duration = 1000) {
  const startTime = performance.now();
  const isDecimal = String(end).includes('.') || end % 1 !== 0;
  
  function update(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const easeOut = 1 - Math.pow(1 - progress, 3);
    const current = start + (end - start) * easeOut;
    
    if (isDecimal) {
      element.textContent = current.toFixed(1);
    } else {
      element.textContent = Math.round(current);
    }
    
    if (progress < 1) {
      requestAnimationFrame(update);
    }
  }
  
  requestAnimationFrame(update);
}

// Parse CSV
function parseCSV(csv) {
  const lines = csv.trim().split('\n');
  return lines.map(line => {
    const result = [];
    let current = '';
    let inQuotes = false;
    
    for (let char of line) {
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  });
}

// Parse currency string
function parseCurrency(str) {
  if (!str || str === 'X' || str === '$0.00') return 0;
  return parseFloat(str.replace(/[$,]/g, '')) || 0;
}

// Format currency
function formatCurrency(num) {
  if (num >= 1000000) return '$' + (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return '$' + (num / 1000).toFixed(0) + 'K';
  return '$' + num.toLocaleString();
}

// Extract rep data from latest section
function extractData(rows) {
  const reps = [];
  let totalsRow = null;
  let lastSectionStart = -1;
  
  // Find the last section
  for (let i = rows.length - 1; i >= 0; i--) {
    if (rows[i][0] === 'Rep' && rows[i][1] === 'Weekly Sets') {
      lastSectionStart = i + 1;
      break;
    }
  }
  
  if (lastSectionStart === -1) return { reps: [], totals: null };
  
  for (let i = lastSectionStart; i < rows.length; i++) {
    const row = rows[i];
    const name = row[0];
    
    if (!name || name === '') break;
    
    if (name === 'Totals') {
      totalsRow = {
        sets: parseInt(row[3]) || 0,  // Monthly Sets
        shows: parseInt(row[4]) || 0,  // Monthly Shows
        closedWon: parseCurrency(row[5])
      };
      break;
    }
    
    if (name.includes('Deactivated') || row[1] === 'X') continue;
    
    const sets = parseInt(row[3]) || 0;  // Monthly Sets
    const shows = parseInt(row[4]) || 0;  // Monthly Shows
    const closedWon = parseCurrency(row[5]);
    const showRate = sets > 0 ? ((shows / sets) * 100).toFixed(0) : 0;
    
    if (sets > 0 || shows > 0) {
      reps.push({
        name: name.trim(),
        sets,
        shows,
        closedWon,
        showRate
      });
    }
  }
  
  reps.sort((a, b) => b.sets - a.sets);
  return { reps, totals: totalsRow };
}

// Update hero stats
function updateHeroStats(data) {
  const { reps, totals } = data;
  
  const totalSets = totals?.sets || reps.reduce((sum, r) => sum + r.sets, 0);
  const totalShows = totals?.shows || reps.reduce((sum, r) => sum + r.shows, 0);
  const totalClosed = totals?.closedWon || reps.reduce((sum, r) => sum + r.closedWon, 0);
  const avgShowRate = totalSets > 0 ? ((totalShows / totalSets) * 100).toFixed(0) : 0;
  
  // Animate values
  animateValue(document.getElementById('totalSets'), 0, totalSets, 1200);
  document.getElementById('setsGoal').textContent = '100';
  
  animateValue(document.getElementById('totalHolds'), 0, totalShows, 1200);
  document.getElementById('holdsGoal').textContent = '60';
  
  const closedEl = document.getElementById('closedWon');
  setTimeout(() => { closedEl.textContent = formatCurrency(totalClosed); }, 1200);
  closedEl.textContent = '$0';
  
  animateValue(document.getElementById('avgDials'), 0, parseFloat(avgShowRate), 1200);
  
  // Progress bars
  setTimeout(() => {
    document.getElementById('setsBar').style.width = `${Math.min(100, (totalSets / 100) * 100)}%`;
    document.getElementById('holdsBar').style.width = `${Math.min(100, (totalShows / 60) * 100)}%`;
    document.getElementById('closedBar').style.width = `${Math.min(100, (totalClosed / 200000) * 100)}%`;
    document.getElementById('dialsBar').style.width = `${Math.min(100, avgShowRate)}%`;
  }, 300);
}

// Update MVP section
function updateMVP(reps) {
  const mvp = reps[0];
  if (!mvp) return;
  
  document.getElementById('mvpName').textContent = mvp.name;
  animateValue(document.getElementById('mvpSets'), 0, mvp.sets, 1000);
  animateValue(document.getElementById('mvpHolds'), 0, mvp.shows, 1000);
  animateValue(document.getElementById('mvpDials'), 0, parseFloat(mvp.showRate), 1000);
  document.getElementById('mvpClosed').textContent = mvp.closedWon > 0 ? formatCurrency(mvp.closedWon) : '$0';
}

// Update leaderboard
function updateLeaderboard(reps) {
  const leaderboard = document.getElementById('leaderboard');
  
  leaderboard.innerHTML = reps.map((rep, i) => {
    const rateClass = rep.showRate >= 50 ? 'good' : rep.showRate >= 30 ? 'warning' : 'low';
    const closedClass = rep.closedWon > 0 ? '' : 'zero';
    
    return `
      <div class="lb-item ${i === 1 ? 'rank-2' : ''} ${i === 2 ? 'rank-3' : ''}">
        <div class="lb-rank">
          <div class="lb-rank-num">${i + 1}</div>
        </div>
        <div class="lb-name">${rep.name}</div>
        <div class="lb-sets">${rep.sets}</div>
        <div class="lb-holds">${rep.shows}</div>
        <div class="lb-dials">
          <span class="dial-indicator ${rateClass}"></span>
          ${rep.showRate}%
        </div>
        <div class="lb-closed ${closedClass}">${rep.closedWon > 0 ? formatCurrency(rep.closedWon) : '—'}</div>
      </div>
    `;
  }).join('');
}

// Create charts
function updateCharts(reps) {
  const names = reps.map(r => r.name.split(' ')[0]);
  const setsData = reps.map(r => r.sets);
  const showsData = reps.map(r => r.shows);
  
  const chartDefaults = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#1a1a24',
        titleColor: '#fff',
        bodyColor: '#a1a1aa',
        borderColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1,
        cornerRadius: 8,
        padding: 12
      }
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '#52525b', font: { family: 'Inter', size: 11 } }
      },
      y: {
        grid: { color: 'rgba(255,255,255,0.03)' },
        ticks: { color: '#52525b', font: { family: 'Inter', size: 11 } },
        beginAtZero: true
      }
    }
  };
  
  // Sets Chart
  if (setsChart) setsChart.destroy();
  setsChart = new Chart(document.getElementById('setsChart'), {
    type: 'bar',
    data: {
      labels: names,
      datasets: [{
        data: setsData,
        backgroundColor: (ctx) => {
          const gradient = ctx.chart.ctx.createLinearGradient(0, 0, 0, 200);
          gradient.addColorStop(0, '#3b82f6');
          gradient.addColorStop(1, '#8b5cf6');
          return gradient;
        },
        borderRadius: 6,
        barThickness: 20
      }]
    },
    options: chartDefaults
  });
  
  // Shows Chart (replacing dials)
  if (dialsChart) dialsChart.destroy();
  dialsChart = new Chart(document.getElementById('dialsChart'), {
    type: 'bar',
    data: {
      labels: names,
      datasets: [{
        data: showsData,
        backgroundColor: '#8b5cf6',
        borderRadius: 6,
        barThickness: 20
      }]
    },
    options: chartDefaults
  });
}

// Fetch and render
async function fetchData() {
  try {
    const response = await fetch(SHEET_URL);
    const csv = await response.text();
    const rows = parseCSV(csv);
    const data = extractData(rows);
    
    updateHeroStats(data);
    updateMVP(data.reps);
    updateLeaderboard(data.reps);
    updateCharts(data.reps);
    
    const now = new Date();
    document.getElementById('lastUpdated').textContent = 
      now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      
  } catch (error) {
    console.error('Error fetching data:', error);
    document.getElementById('lastUpdated').textContent = 'Error';
  }
}

function refreshData() {
  document.getElementById('lastUpdated').textContent = '...';
  fetchData();
}

// Initialize
fetchData();
setInterval(fetchData, 5 * 60 * 1000);
