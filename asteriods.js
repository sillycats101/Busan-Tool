const canvas = document.getElementById('asteroidCanvas');
const ctx = canvas.getContext('2d');

// Important: set canvas pixel width/height to match window
function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

class Asteroid {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = Math.random() * canvas.width;
    this.y = Math.random() * canvas.height;
    this.size = Math.random() * 6 + 3; // bigger size to see easily
    this.speed = Math.random() * 2 + 1; // faster
  }

  update() {
    this.x -= this.speed;
    if (this.x < -this.size) this.x = canvas.width + this.size;
  }

  draw() {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

const asteroids = [];
for (let i = 0; i < 200; i++) {
  asteroids.push(new Asteroid());
}

function animate() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  asteroids.forEach(a => {
    a.update();
    a.draw();
  });
  requestAnimationFrame(animate);
}

animate();
np