// Runs the computer's search off the main thread so the board stays responsive.
// The page opens it as ai-worker.js?v=<version>: the same query gets fresh copies of the engine and the AI.
importScripts('engine.js' + self.location.search, 'ai.js' + self.location.search);

onmessage = (e) => {
    const {id, state, level, seed} = e.data;
    postMessage({id, uci: ChessAI.bestMove(state, level, seed)});
};
