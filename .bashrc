# Add Opcode harness scripts to PATH
export PATH="/workspaces/arborea/scripts:$PATH"

# Enable auto-completion for wt command (simple completion)
_wt_complete() {
  local cur_word="${COMP_WORDS[COMP_CWORD]}"
  local prev_word="${COMP_WORDS[COMP_CMD-1]}"
  local all_wt=$(ls -1 /workspaces/arborea/.tools 2>/dev/null || true)
  COMPREPLY=( $(compgen -W \"$all_wt\" -- \"$cur_word\"))
}
complete -F _wt_complete wt