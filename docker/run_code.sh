#!/bin/sh
# run_code.sh
# -----------
# Entry-point script copied into Docker containers by executor.js.
#
# Usage: run_code.sh <language> <stdin_payload>
#   language     : python | cpp | javascript
#   stdin_payload: the test-case input, passed as the second argument
#                  and piped into the user program via stdin.
#
# The script:
#   1. Selects the correct command for the given language.
#   2. For C++ — compiles first; exits with code 1 on compile error.
#   3. Runs the program with stdin coming from the payload argument.
#   4. Exits with the program's exit code so the caller can detect crashes.

LANGUAGE="$1"
STDIN_DATA="$2"

case "$LANGUAGE" in
  python)
    echo "$STDIN_DATA" | python3 /code/solution.py
    ;;

  cpp)
    # Compile into writable /tmp (read-only root filesystem)
    g++ -O2 -o /tmp/a.out /code/solution.cpp 2>&1
    COMPILE_STATUS=$?
    if [ $COMPILE_STATUS -ne 0 ]; then
      exit 1   # signal compile error back to executor.js
    fi
    echo "$STDIN_DATA" | /tmp/a.out
    ;;

  javascript)
    echo "$STDIN_DATA" | node /code/solution.js
    ;;

  *)
    echo "Unsupported language: $LANGUAGE" >&2
    exit 2
    ;;
esac
