import { Utils, Vector2 } from './utils.js';

export const GRAVITATIONAL_CONSTANT = 6.674e-11;
export const SCALE_FACTOR = 1e15;

export class PhysicsBody {
    constructor(x, y, mass, radius, isStatic = false) {
        this.position = new Vector2(x, y);
        this.velocity = new Vector2();
        this.acceleration = new Vector2();
        this.mass = mass;
        this.radius = radius;
        this.isStatic = isStatic;
        this.angle = 0;
        this.angularVelocity = 0;
        this.id = Utils.uuid();
    }

    applyForce(force) {
        if (!this.isStatic) {
            this.acceleration = this.acceleration.add(force.div(this.mass));
        }
    }

    update(deltaTime) {
        if (this.isStatic) return;

        this.velocity = this.velocity.add(this.acceleration.mul(deltaTime));
        this.position = this.position.add(this.velocity.mul(deltaTime));
        this.acceleration = new Vector2();
        this.angle += this.angularVelocity * deltaTime;
    }

    getSpeed() {
        return this.velocity.length();
    }

    getMomentum() {
        return this.velocity.mul(this.mass);
    }

    getKineticEnergy() {
        const speed = this.getSpeed();
        return 0.5 * this.mass * speed * speed;
    }
}

export class GravitySystem {
    constructor() {
        this.bodies = [];
        this.gravityStrength = 120;
        this.minDistance = 80;
    }

    addBody(body) {
        if (!this.bodies.includes(body)) {
            this.bodies.push(body);
        }
        return body;
    }

    removeBody(body) {
        const index = this.bodies.indexOf(body);
        if (index > -1) {
            this.bodies.splice(index, 1);
        }
    }

    clear() {
        this.bodies = [];
    }

    calculateGravitationalForce(body1, body2) {
        const direction = body2.position.sub(body1.position);
        const distance = direction.length();
        
        if (distance < this.minDistance) {
            return new Vector2();
        }

        const forceMagnitude = (this.gravityStrength * body1.mass * body2.mass) / (distance * distance);
        return direction.normalize().mul(forceMagnitude);
    }

    calculateNetForce(body) {
        let netForce = new Vector2();
        
        for (const other of this.bodies) {
            if (other !== body) {
                netForce = netForce.add(this.calculateGravitationalForce(body, other));
            }
        }
        
        return netForce;
    }

    getGravityFieldAtPosition(x, y) {
        const pos = new Vector2(x, y);
        let field = new Vector2();
        
        for (const body of this.bodies) {
            if (body.mass > 0) {
                const direction = body.position.sub(pos);
                const distance = direction.length();
                
                if (distance > this.minDistance) {
                    const fieldStrength = (this.gravityStrength * body.mass) / (distance * distance);
                    field = field.add(direction.normalize().mul(fieldStrength));
                }
            }
        }
        
        return field;
    }

    getSlingshotEffect(body, celestialBody) {
        const relativeVelocity = body.velocity.sub(celestialBody.velocity || new Vector2());
        const approachAngle = Math.atan2(relativeVelocity.y, relativeVelocity.x);
        
        const toBody = celestialBody.position.sub(body.position);
        const distance = toBody.length();
        
        const closestApproach = distance - celestialBody.radius;
        const massRatio = celestialBody.mass / body.mass;
        
        const boostFactor = Math.min(2.0, 1.0 + (massRatio / 1000) * (celestialBody.radius / Math.max(closestApproach, 10)));
        
        return {
            boostFactor,
            closestApproach,
            approachAngle,
            isInSlingshotZone: distance < celestialBody.radius * 5 && distance > celestialBody.radius * 1.2
        };
    }

    predictOrbit(body, centralBody, steps = 100, timeStep = 60) {
        const predictions = [];
        const tempBody = {
            position: body.position.clone(),
            velocity: body.velocity.clone(),
            mass: body.mass
        };

        for (let i = 0; i < steps; i++) {
            const direction = centralBody.position.sub(tempBody.position);
            const distance = direction.length();
            
            if (distance < this.minDistance) break;
            
            const forceMagnitude = (this.gravityStrength * tempBody.mass * centralBody.mass) / (distance * distance);
            const acceleration = direction.normalize().mul(forceMagnitude / tempBody.mass);
            
            tempBody.velocity = tempBody.velocity.add(acceleration.mul(timeStep));
            tempBody.position = tempBody.position.add(tempBody.velocity.mul(timeStep));
            
            predictions.push({
                x: tempBody.position.x,
                y: tempBody.position.y
            });
        }

        return predictions;
    }

    calculateEscapeVelocity(body, centralBody) {
        const distance = body.position.distanceTo(centralBody.position);
        return Math.sqrt((2 * this.gravityStrength * centralBody.mass) / distance);
    }

    checkCollision(body1, body2) {
        const distance = body1.position.distanceTo(body2.position);
        return distance < (body1.radius + body2.radius);
    }

    resolveElasticCollision(body1, body2) {
        const normal = body2.position.sub(body1.position).normalize();
        const relativeVelocity = body2.velocity.sub(body1.velocity);
        const velocityAlongNormal = relativeVelocity.dot(normal);

        if (velocityAlongNormal > 0) return;

        const restitution = 0.8;
        const impulse = -(1 + restitution) * velocityAlongNormal / (1 / body1.mass + 1 / body2.mass);
        const impulseVector = normal.mul(impulse);

        if (!body1.isStatic) {
            body1.velocity = body1.velocity.sub(impulseVector.div(body1.mass));
        }
        if (!body2.isStatic) {
            body2.velocity = body2.velocity.add(impulseVector.div(body2.mass));
        }
    }

    update(deltaTime) {
        for (let i = 0; i < this.bodies.length; i++) {
            for (let j = i + 1; j < this.bodies.length; j++) {
                const body1 = this.bodies[i];
                const body2 = this.bodies[j];

                if (!body1.isStatic) {
                    const force = this.calculateGravitationalForce(body1, body2);
                    body1.applyForce(force);
                }

                if (!body2.isStatic) {
                    const force = this.calculateGravitationalForce(body2, body1);
                    body2.applyForce(force);
                }
            }
        }

        for (const body of this.bodies) {
            body.update(deltaTime);
        }

        for (let i = 0; i < this.bodies.length; i++) {
            for (let j = i + 1; j < this.bodies.length; j++) {
                const body1 = this.bodies[i];
                const body2 = this.bodies[j];
                if (this.checkCollision(body1, body2)) {
                    if (body1.isStatic || body2.isStatic) {
                        this.resolveElasticCollision(body1, body2);
                    }
                }
            }
        }
    }
}

export class CelestialBody extends PhysicsBody {
    constructor(x, y, mass, radius, type = 'planet') {
        super(x, y, mass, radius, true);
        this.type = type;
        this.name = '';
        this.color = '#ffffff';
        this.atmosphere = null;
        this.resources = {};
        this.orbitCenter = null;
        this.orbitRadius = 0;
        this.orbitSpeed = 0;
        this.orbitAngle = 0;
        this.gravityWellRadius = radius * 10;
    }

    setOrbit(centerBody, radius, speed) {
        this.orbitCenter = centerBody;
        this.orbitRadius = radius;
        this.orbitSpeed = speed;
        this.orbitAngle = Math.random() * Math.PI * 2;
        this.updateOrbitPosition(0);
    }

    updateOrbitPosition(deltaTime) {
        if (this.orbitCenter) {
            this.orbitAngle += this.orbitSpeed * deltaTime;
            this.position.x = this.orbitCenter.position.x + Math.cos(this.orbitAngle) * this.orbitRadius;
            this.position.y = this.orbitCenter.position.y + Math.sin(this.orbitAngle) * this.orbitRadius;
        }
    }

    getSurfaceGravity() {
        return (GRAVITATIONAL_CONSTANT * this.mass) / (this.radius * this.radius);
    }

    getEscapeVelocity() {
        return Math.sqrt((2 * GRAVITATIONAL_CONSTANT * this.mass) / this.radius);
    }
}

export class Star extends CelestialBody {
    constructor(x, y, mass, radius, spectralType = 'G') {
        super(x, y, mass, radius, 'star');
        this.spectralType = spectralType;
        this.temperature = this.getTemperatureFromSpectralType();
        this.luminosity = this.getLuminosityFromSpectralType();
        this.color = this.getColorFromTemperature();
        this.solarWindStrength = 1.0;
    }

    getTemperatureFromSpectralType() {
        const temps = { 'O': 30000, 'B': 20000, 'A': 9000, 'F': 7000, 'G': 5500, 'K': 4000, 'M': 3000 };
        return temps[this.spectralType] || 5500;
    }

    getLuminosityFromSpectralType() {
        const lum = { 'O': 1000000, 'B': 10000, 'A': 100, 'F': 5, 'G': 1, 'K': 0.1, 'M': 0.01 };
        return lum[this.spectralType] || 1;
    }

    getColorFromTemperature() {
        const t = this.temperature;
        let r, g, b;
        
        if (t <= 6600) {
            r = 255;
            g = Math.min(255, 99.4708025861 * Math.log(t / 100) - 161.1195681661);
            b = t <= 1900 ? 0 : Math.min(255, 138.5177312231 * Math.log((t / 100) - 10) - 305.0447927307);
        } else {
            r = Math.min(255, 329.698727446 * Math.pow((t / 100) - 60, -0.1332047592));
            g = Math.min(255, 288.1221695283 * Math.pow((t / 100) - 60, -0.0755148492));
            b = 255;
        }
        
        return `rgb(${Math.floor(r)}, ${Math.floor(g)}, ${Math.floor(b)})`;
    }

    getHabitableZone() {
        const inner = Math.sqrt(this.luminosity / 1.1);
        const outer = Math.sqrt(this.luminosity / 0.53);
        return { inner: inner * 1e9, outer: outer * 1e9 };
    }
}

export class Planet extends CelestialBody {
    constructor(x, y, mass, radius, planetType = 'terrestrial') {
        super(x, y, mass, radius, 'planet');
        this.planetType = planetType;
        this.ecosystem = null;
        this.hasMagneticField = Math.random() > 0.3;
        this.tilt = Math.random() * Math.PI * 0.5;
        this.dayLength = Utils.random(4, 72) * 3600;
        this.satellites = [];
    }

    isInHabitableZone(star) {
        const zone = star.getHabitableZone();
        const distance = this.position.distanceTo(star.position);
        return distance >= zone.inner && distance <= zone.outer;
    }

    generateEcosystem() {
        const types = {
            barren: { color: '#8b7355', atmosphere: null, life: false },
            desert: { color: '#daa520', atmosphere: 'thin', life: false },
            ocean: { color: '#1e90ff', atmosphere: 'dense', life: true },
            jungle: { color: '#228b22', atmosphere: 'oxygen-rich', life: true },
            ice: { color: '#b0e0e6', atmosphere: 'thin', life: false },
            volcanic: { color: '#ff4500', atmosphere: 'toxic', life: false },
            gas: { color: '#deb887', atmosphere: 'dense', life: false }
        };
        
        const typeData = types[this.planetType] || types.barren;
        this.color = typeData.color;
        this.atmosphere = typeData.atmosphere;
        this.hasLife = typeData.life;
        
        if (this.hasLife) {
            this.biodiversity = Utils.random(0.1, 1.0);
            this.ecosystem = this.generateEcosystemDetails();
        }
    }

    generateEcosystemDetails() {
        return {
            dominantLifeform: Utils.randomChoice(['植物', '昆虫', '海洋生物', '菌类', '晶体生物']),
            complexity: Utils.randomInt(1, 10),
            resources: {
                organic: Utils.random(100, 10000),
                rareElements: Utils.random(0, 1000)
            }
        };
    }
}
