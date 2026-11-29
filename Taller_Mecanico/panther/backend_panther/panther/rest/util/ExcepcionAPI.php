
<?php
if (class_exists('ExcepcionAPI', false)) {
    return;
} 

class ExcepcionAPI extends Exception
{
    public $state;

    public function __construct($state, $code, $message)
    {
        $this->state = $state;
        parent::__construct($message, (int) $code);
    }

    public function getState()
    {
        return $this->state;
    }

    public function setState($state)
    {
        $this->state = $state;
    }
}
?>

