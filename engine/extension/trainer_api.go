// Backgammon Trainer extension to foochu/bgweb-api.
// Copyright (C) 2027 itay. Licensed GPL-3.0-or-later, like the engine it extends.
//
// Copied to internal/api/ by scripts/build-engine.sh.

package api

import (
	"bgweb-api/internal/gnubg"
	"bgweb-api/internal/openapi"
	"fmt"
)

// EvaluateAfterPlay evaluates the position after args.Player has moved, from
// that player's point of view. args.Dice is ignored.
func EvaluateAfterPlay(args openapi.MoveArgs) (*openapi.Evaluation, error) {
	var board = gnubg.TanBoard{layoutToGNU(args.Board.X), layoutToGNU(args.Board.O)}
	var player = 1
	if args.Player == "o" {
		player = 0
	}

	move, err := gnubg.EvaluateAfterPlay(board, player)
	if err != nil {
		return nil, fmt.Errorf("error in gnubg.EvaluateAfterPlay(): %v", err)
	}

	info := move.GetEvalInfo()
	return &openapi.Evaluation{
		Info: &openapi.EvalInfo{Cubeful: info.Cubeful, Plies: info.Plies + 1},
		Eq:   outputEquity(move.GetEquity()),
		Probability: &openapi.Probability{
			Win:    fformat(move.GetProbWin()),
			WinG:   fformat(move.GetProbWinG()),
			WinBG:  fformat(move.GetProbWinBG()),
			Lose:   fformat(move.GetProbLose()),
			LoseG:  fformat(move.GetProbLoseG()),
			LoseBG: fformat(move.GetProbLoseBG()),
		},
	}, nil
}
