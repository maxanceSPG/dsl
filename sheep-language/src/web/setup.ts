import { MonacoLanguageClient } from 'monaco-languageclient';
import type { Scene, SerializedScene } from './simulator/scene.js';
import { Block } from './lib/block.js';
import { Wall } from './lib/wall.js';
import { Robot } from './lib/robot.js';
import p5 from './lib/sketch.js';

/**
 * Function to setup the simulator and the different notifications exchanged between the client and the server.
 * @param client the Monaco client, used to send and listen notifications.
 * @param uri the URI of the document, useful for the server to know which document is currently being edited.
 */
export function setup(client: MonacoLanguageClient, uri: string) {
    const win = window as any;

    // Modals for Validation & Execution errors
    const errorModal = document.getElementById('errorModal')! as HTMLElement;
    const validModal = document.getElementById('validModal')! as HTMLElement;
    const errorModalBody = document.querySelector('#errorModal .modal-body')! as HTMLElement;
    const closeError = document.querySelector('#errorModal .close')! as HTMLElement;
    const closeValid = document.querySelector('#validModal .close')! as HTMLElement;

    closeError.onclick = function () {
        errorModal.style.display = 'none';
    };
    closeValid.onclick = function () {
        validModal.style.display = 'none';
    };
    window.onclick = function (event) {
        if (event.target == validModal) {
            validModal.style.display = 'none';
        }
        if (event.target == errorModal) {
            errorModal.style.display = 'none';
        }
    };

    function showErrors(errors: string[]) {
        errorModalBody.replaceChildren();
        const list = document.createElement('ul');
        for (const err of errors) {
            const item = document.createElement('li');
            item.textContent = err;
            list.appendChild(item);
        }
        errorModalBody.appendChild(list);
        errorModal.style.display = 'block';
    }

    const hello = async (person: string) => {
        console.log(`Hello ${person}!`);
    };

    const validate = async (errors: string[]) => {
        console.info('Validating current code...');
        if (errors.length > 0) {
            showErrors(errors);
        } else {
            validModal.style.display = 'block';
        }
    };

    const execute = async (scene: Scene | SerializedScene) => {
        setupSimulator(scene);
    };

    function setupSimulator(scene: Scene | SerializedScene) {
        const wideSide = Math.max(scene.size.x, scene.size.y);
        const factor = 1000 / wideSide;

        // Reset previous simulation state
        win.entities = [];
        win.time = 0;
        win.lastTimestamp = 0;
        win.scene = scene;

        scene.entities.forEach((entity) => {
            if (entity.type === 'Wall') {
                win.entities.push(new Wall(
                    entity.pos.x * factor,
                    entity.pos.y * factor,
                    entity.size.x * factor,
                    entity.size.y * factor,
                    p5
                ));
            }
            if (entity.type === 'Block') {
                win.entities.push(new Block(
                    entity.pos.x * factor,
                    entity.pos.y * factor,
                    entity.size.x * factor,
                    entity.size.y * factor,
                    p5
                ));
            }
        });

        const initialState = scene.timestamps.length > 0 ? scene.timestamps[0] : scene.robot;
        win.p5robot = new Robot(
            factor,
            initialState.pos.x,
            initialState.pos.y,
            initialState.size.x * factor,
            initialState.size.y * factor,
            initialState.rad,
            p5
        );
    }

    // Listen to custom notifications coming from the server
    client.onNotification('custom/hello', hello);
    client.onNotification('custom/validate', validate);
    client.onNotification('custom/execute', execute);
    client.onNotification('custom/executeError', showErrors);

    // Wire UI buttons (called from index.html)
    win.hello = () => client.sendNotification('custom/hello', uri);
    win.typecheck = () => client.sendNotification('custom/validate', uri);
    win.execute = () => client.sendNotification('custom/execute', uri);
}
