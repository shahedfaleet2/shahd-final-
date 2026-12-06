
const navButtons = document.querySelectorAll('.nav-btn');
const pages = document.querySelectorAll('.page');

navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        navButtons.forEach(b => b.classList.remove('active'));
        pages.forEach(p => p.classList.remove('active'));

        btn.classList.add('active');
        const targetId = btn.getAttribute('data-target');
        document.getElementById(targetId).classList.add('active');
    });
});

const ROWS = 18;
const COLS = 36;
let gridData = [];
let startNode = { r: 4, c: 3 };
let endNode = { r: 12, c: 28 };
let isMouseDown = false;
let isRunning = false;
let simulationCount = 0;

const gridEl = document.getElementById('grid');
const brushSelect = document.getElementById('brush-select');
const algoSelect = document.getElementById('algo-select');
const speedSlider = document.getElementById('speed-slider');

function createGrid() {
    gridEl.innerHTML = '';
    gridData = [];

    for (let r = 0; r < ROWS; r++) {
        const rowArr = [];
        for (let c = 0; c < COLS; c++) {
            const cellEl = document.createElement('div');
            cellEl.className = 'cell';
            cellEl.dataset.r = r;
            cellEl.dataset.c = c;

            const node = {
                r, c,
                isWall: false,
                weight: 1,
                distance: Infinity,
                heuristic: 0,
                visited: false,
                previous: null,
                el: cellEl
            };

            if (r === startNode.r && c === startNode.c) cellEl.classList.add('start');
            if (r === endNode.r && c === endNode.c) cellEl.classList.add('end');
            cellEl.addEventListener('mousedown', () => {
                if (isRunning) return;
                isMouseDown = true;
                applyBrush(node);
            });
            cellEl.addEventListener('mouseenter', () => {
                if (isMouseDown && !isRunning) applyBrush(node);
            });

            gridEl.appendChild(cellEl);
            rowArr.push(node);
        }
        gridData.push(rowArr);
    }
}

document.addEventListener('mouseup', () => isMouseDown = false);

function applyBrush(node) {
    const brush = brushSelect.value;
    const isStart = (node.r === startNode.r && node.c === startNode.c);
    const isEnd = (node.r === endNode.r && node.c === endNode.c);

    if (brush === 'start' && !isEnd) {
        gridData[startNode.r][startNode.c].el.classList.remove('start');
        startNode = { r: node.r, c: node.c };
        node.isWall = false;
        node.weight = 1;
        node.el.className = 'cell start';
        node.el.textContent = '';
        return;
    }

    if (brush === 'end' && !isStart) {
        gridData[endNode.r][endNode.c].el.classList.remove('end');
        endNode = { r: node.r, c: node.c };
        node.isWall = false;
        node.weight = 1;
        node.el.className = 'cell end';
        node.el.textContent = '';
        return;
    }

    if (isStart || isEnd) return;

    if (brush === 'wall') {
        node.isWall = true;
        node.weight = 1;
        node.el.className = 'cell wall';
        node.el.textContent = '';
    } else if (brush === 'weight') {
        node.isWall = false;
        node.weight = 5;
        node.el.className = 'cell weight';
        node.el.textContent = '5';
    } else if (brush === 'erase') {
        node.isWall = false;
        node.weight = 1;
        node.el.className = 'cell';
        node.el.textContent = '';
    }
}

function getNeighbors(node) {
    const neighbors = [];
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of dirs) {
        const nr = node.r + dr;
        const nc = node.c + dc;
        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && !gridData[nr][nc].isWall) {
            neighbors.push(gridData[nr][nc]);
        }
    }
    return neighbors;
}

function runAlgorithm(algoType) {
    const visitedOrder = [];
    const start = gridData[startNode.r][startNode.c];
    const end = gridData[endNode.r][endNode.c];

    if (algoType === 'bfs' || algoType === 'dfs') {
        const list = [start];
        start.visited = true;

        while (list.length > 0) {
            const current = algoType === 'bfs' ? list.shift() : list.pop();
            visitedOrder.push(current);
            if (current === end) return visitedOrder;

            for (const neighbor of getNeighbors(current)) {
                if (!neighbor.visited) {
                    neighbor.visited = true;
                    neighbor.previous = current;
                    list.push(neighbor);
                }
            }
        }
        return visitedOrder;
    }

    // Dijkstra & A*
    const unvisited = [];
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            gridData[r][c].heuristic = algoType === 'astar'
                ? Math.abs(r - end.r) + Math.abs(c - end.c)
                : 0;
            unvisited.push(gridData[r][c]);
        }
    }
    start.distance = 0;

    while (unvisited.length > 0) {
        unvisited.sort((a, b) => (a.distance + a.heuristic) - (b.distance + b.heuristic));
        const closest = unvisited.shift();

        if (closest.distance === Infinity) return visitedOrder;
        closest.visited = true;
        visitedOrder.push(closest);

        if (closest === end) return visitedOrder;

        for (const neighbor of getNeighbors(closest)) {
            if (!neighbor.visited) {
                const newDist = closest.distance + neighbor.weight;
                if (newDist < neighbor.distance) {
                    neighbor.distance = newDist;
                    neighbor.previous = closest;
                }
            }
        }
    }
    return visitedOrder;
}

const sleep = ms => new Promise(res => setTimeout(res, ms));

function formatTime(ms) {
    const totalSec = Math.floor(ms / 1000);
    const hrs = String(Math.floor(totalSec / 3600)).padStart(2, '0');
    const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
    const secs = String(totalSec % 60).padStart(2, '0');
    return `${hrs}:${mins}:${secs}`;
}

async function visualize() {
    if (isRunning) return;
    clearPathOnly();
    isRunning = true;

    const algoType = algoSelect.value;
    const algoName = algoSelect.options[algoSelect.selectedIndex].text;
    const startTime = Date.now();
    const timerInterval = setInterval(() => {
        document.getElementById('stat-time').textContent = formatTime(Date.now() - startTime);
    }, 200);

    const visitedOrder = runAlgorithm(algoType);
    const delay = 52 - parseInt(speedSlider.value);

    for (let i = 0; i < visitedOrder.length; i++) {
        const node = visitedOrder[i];
        document.getElementById('stat-visited').textContent = i + 1;

        if (!(node.r === startNode.r && node.c === startNode.c) &&
            !(node.r === endNode.r && node.c === endNode.c)) {
            node.el.classList.add('visited');
        }
        await sleep(delay);
    }

    const shortestPath = [];
    let curr = gridData[endNode.r][endNode.c];
    let totalCost = 0;
    let found = false;

    if (curr.previous !== null || curr === gridData[startNode.r][startNode.c]) {
        found = true;
        while (curr !== null) {
            shortestPath.unshift(curr);
            if (curr !== gridData[startNode.r][startNode.c]) {
                totalCost += curr.weight;
            }
            curr = curr.previous;
        }
    }

    for (const node of shortestPath) {
        if (!(node.r === startNode.r && node.c === startNode.c) &&
            !(node.r === endNode.r && node.c === endNode.c)) {
            node.el.classList.remove('visited');
            node.el.classList.add('path');
        }
        document.getElementById('stat-cost').textContent = totalCost;
        await sleep(25);
    }

    clearInterval(timerInterval);
    const finalTime = formatTime(Date.now() - startTime);
    document.getElementById('stat-time').textContent = finalTime;

    addHistoryRecord(algoName, visitedOrder.length, found ? totalCost : '-', finalTime, found);
    isRunning = false;
}

function clearPathOnly() {
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const node = gridData[r][c];
            node.distance = Infinity;
            node.visited = false;
            node.previous = null;
            node.el.classList.remove('visited', 'path');
        }
    }
    document.getElementById('stat-visited').textContent = '0';
    document.getElementById('stat-cost').textContent = '0';
    document.getElementById('stat-time').textContent = '00:00:00';
}

function generateRandomMaze() {
    if (isRunning) return;
    createGrid();
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if ((r === startNode.r && c === startNode.c) || (r === endNode.r && c === endNode.c)) continue;
            const rand = Math.random();
            if (rand < 0.25) {
                gridData[r][c].isWall = true;
                gridData[r][c].el.classList.add('wall');
            } else if (rand < 0.33) {
                gridData[r][c].weight = 5;
                gridData[r][c].el.classList.add('weight');
                gridData[r][c].el.textContent = '5';
            }
        }
    }
}

function addHistoryRecord(algo, visited, cost, time, found) {
    const tbody = document.getElementById('history-body');
    const emptyRow = tbody.querySelector('.empty-row');
    if (emptyRow) emptyRow.remove();

    simulationCount++;
    const tr = document.createElement('tr');
    tr.innerHTML = `
        <td>${simulationCount}</td>
        <td>${algo}</td>
        <td>${visited}</td>
        <td>${cost}</td>
        <td>${time}</td>
        <td style="color: ${found ? '#4ade80' : '#f87171'}; font-weight: bold;">
            ${found ? 'تم الوصول للهدف' : 'مسار مسدود'}
        </td>
    `;
    tbody.prepend(tr);
}

document.getElementById('btn-run').addEventListener('click', visualize);
document.getElementById('btn-clear-path').addEventListener('click', () => { if (!isRunning) clearPathOnly(); });
document.getElementById('btn-reset').addEventListener('click', () => { if (!isRunning) { createGrid(); clearPathOnly(); } });
document.getElementById('btn-maze').addEventListener('click', generateRandomMaze);
document.getElementById('btn-clear-history').addEventListener('click', () => {
    simulationCount = 0;
    document.getElementById('history-body').innerHTML = `
        <tr class="empty-row"><td colspan="6">تم مسح السجل.</td></tr>
    `;
});

createGrid();