Feature: Capturing README screenshots
  As a maintainer
  I want fresh high-resolution screenshots of the game's main views
  So the README hero image and screenshots gallery reflect the current build

  Background:
    Given the game is loaded at 1280 by 720

  Scenario: Default signal room view, starting position facing east
    Given the run has started
    Then I capture the view as "screenshot-signal-room.png"

  Scenario: Map overlay opened with the M key
    Given the run has started
    When I press the "m" key
    Then the map overlay is open
    Then I capture the view as "screenshot-map-overlay.png"

  Scenario: Pack overlay opened with the I key
    Given the run has started
    When I press the "i" key
    Then the pack overlay is open and says the pack is empty
    Then I capture the view as "screenshot-pack-overlay.png"

  Scenario: Archipelago / world map view
    # There is no key binding for a world or archipelago map in-game; capture
    # the title screen shown at load instead (the view available).
    Then I capture the view as "screenshot-archipelago-map.png"

  Scenario: Exploration view after walking forward with W
    Given the run has started
    When I hold "w" for 600 milliseconds
    Then I capture the view as "screenshot-exploration.png"
