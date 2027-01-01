// Backgammon Trainer extension to foochu/bgweb-api.
// Copyright (C) 2027 itay. Licensed GPL-3.0-or-later, like the engine it extends.
//
// Copied to internal/gnubg/ by scripts/build-engine.sh. It adds a file and
// changes none of the upstream ones.

package gnubg

// EvaluateAfterPlay evaluates a position reached by a play, from the point of
// view of the player who made it. It uses the same evaluation settings as
// FindMoves, but always at the full search depth, so that a play that the move
// filter dropped early can be compared fairly with the best one.
//
// The board has the same layout as in FindMoves.
func EvaluateAfterPlay(board TanBoard, player int) (Move, error) {
	var anBoard _TanBoard
	if player == 1 {
		anBoard = _TanBoard{board[1], board[0]}
	} else {
		anBoard = _TanBoard{board[0], board[1]}
	}

	var ci = _CubeInfo{
		nCube:      1,
		fCubeOwner: -1,
		fMove:      player,
		fJacoby:    true,
		fBeavers:   true,
		bgv:        _VARIATION_STANDARD,
	}
	var ec = _EvalContext{nPlies: 2, fUsePrune: true, fDeterministic: true}

	var tld = _ThreadLocalData{}
	var move = _Move{}
	move.key.fromBoard(anBoard)
	if err := scoreMove(&tld, nil, &move, &ci, &ec, ec.nPlies); err != nil {
		return nil, err
	}
	return move, nil
}
