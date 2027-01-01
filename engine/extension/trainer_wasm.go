// Backgammon Trainer extension to foochu/bgweb-api.
// Copyright (C) 2027 itay. Licensed GPL-3.0-or-later, like the engine it extends.
//
// Copied to cmd/wasm/ by scripts/build-engine.sh. Registers one extra function
// next to upstream's wasm_get_moves. It is registered before the engine data
// has loaded, so callers must wait for wasm_get_moves to appear.

package main

import (
	"bgweb-api/internal/api"
	"bgweb-api/internal/openapi"
	"encoding/json"
	"fmt"
	"syscall/js"
)

func init() {
	js.Global().Set("wasm_evaluate_after_play", js.FuncOf(evaluateAfterPlay))
}

func evaluateAfterPlay(this js.Value, input []js.Value) interface{} {
	var args openapi.MoveArgs
	if err := json.Unmarshal([]byte(input[0].String()), &args); err != nil {
		return trainerError(err)
	}
	evaluation, err := api.EvaluateAfterPlay(args)
	if err != nil {
		return trainerError(err)
	}
	bytes, err := json.Marshal(evaluation)
	if err != nil {
		return trainerError(err)
	}
	return js.ValueOf(string(bytes))
}

func trainerError(err error) interface{} {
	bytes, _ := json.Marshal(map[string]string{"error": fmt.Sprint(err)})
	return js.ValueOf(string(bytes))
}
