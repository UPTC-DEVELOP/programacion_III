<?php
/** * <b>Descripcion:</b> Clase que <br/> Realiza la administración de las peticiones de usuario
 * <b>Caso de Uso:</b> PANTHER-Seguridad <br/> 
 * @author Josué Nicolás Pinzón Villamil <a href = "mailto:jpinzon@j4sysol.com">jpinzon@j4sysol.com</a>
 */
/**
 * *Importa los resources necesarios para el funcionamiento de la clase
 */

require_once __DIR__ . '/cxn/Connection.php';

require_once __DIR__ . '/ctrl/core/commun/Request.php';
require_once __DIR__ . '/ctrl/core/commun/IRequest.php';

require_once __DIR__ . '/ctrl/core/segurity/Users.php';
require_once __DIR__ . '/ctrl/core/segurity/UserAction.php';
require_once __DIR__ . '/ctrl/core/segurity/Roles.php';

require_once __DIR__ . '/ctrl/business/Productos.php';
require_once __DIR__ . '/ctrl/business/Servicios.php';
require_once __DIR__ . '/ctrl/business/Vehiculos.php';
require_once __DIR__ . '/ctrl/business/Facturas.php';
require_once __DIR__ . '/ctrl/business/SolicitudesServicio.php';        
require_once __DIR__ . '/ctrl/business/Locations.php';

require_once __DIR__ . '/view/ViewAPI.php';
require_once __DIR__ . '/view/ViewXML.php';
require_once __DIR__ . '/view/ViewJSON.php';

require_once __DIR__ . '/util/ExcepcionAPI.php';
require_once __DIR__ . '/util/Status.php';
require_once __DIR__ . '/util/MessageUser.php';
require_once __DIR__ . '/util/FormatType.php';
require_once __DIR__ . '/util/ContentBody.php';
require_once __DIR__ . '/util/ResourcesURL.php';
require_once __DIR__ . '/util/JSONUtil.php';

require_once __DIR__ . '/model/core/segurity/User.php';
require_once __DIR__ . '/querys/core/SegurityQuery.php';

require_once __DIR__ . '/ctrl/business/Persons.php';
require_once __DIR__ . '/ctrl/business/DocumentTypes.php'; 
require_once __DIR__ . '/ctrl/business/Tecnicos.php';
require_once __DIR__ . '/ctrl/business/Cargos.php';
require_once __DIR__ . '/ctrl/business/Especialidades.php';

require_once __DIR__ . '/model/business/Person.php';
require_once __DIR__ . '/querys/business/BusinessQuery.php';

// Preparar manejo de excepciones
/**
 * *Formatos permitidos enviados por parametro
 */
$format = isset($_GET[FORMAT]) ? $_GET[FORMAT] : JSON;

switch ($format) {
    case XML:
        $view = new ViewXML();
        break;
    case JSON:
    default:
        $view = new ViewJSON();
}

/**
 * *Manejo de excepciones para el componente
 */
set_exception_handler(function ($exception) use ($view) {
    if ($exception instanceof ExcepcionAPI) {
        $bodyAnswer = new ContentBody(
            $exception->getState(),
            $exception->getCode(),
            $exception->getMessage()
        );
    } else {
        $bodyAnswer = new ContentBody(INTERNAL_SERVER_ERROR, ST500, $exception->getMessage());
    }
    $view->viewPrint($bodyAnswer);
});

// Extraer segmento de la url
if (isset($_GET['PATH_INFO'])){
    $request = explode('/', $_GET['PATH_INFO']);
    //Descomentariar para saber url
   // print_r($request);
}
else{
    throw new ExcepcionAPI(BAD_REQUEST, ST400, error_url);
}

// Separación de resources de la url
$resource = array_shift($request);
// Recursos existentes para servicios rest
$resourcesExisting = RESOURCES_URL;

// Comprobar si existe el resource
if (! in_array($resource, $resourcesExisting)) {
    throw new ExcepcionAPI(NOT_FOUND, ST404, error_notExist);
}

$method = strtolower($_SERVER['REQUEST_METHOD']);

// Filtrar método
switch ($method) {
    case 'get':
    case 'post':
    case 'put':
    case 'delete':
        {
           if (method_exists($resource, $method)) {
            // Instanciar el objeto para compatibilidad con PHP 8
            $objResource = new $resource();
            
            // Invoca para inicializar nombre de tabla
            call_user_func(array(
                $objResource,
                INIT_TABLE
            ));
            // Invoca la funciones http
            $answer = call_user_func(array(
                $objResource,
                $method
            ), $request);
            $view->viewPrint($answer);
            break;
        }else{
            throw new ExcepcionAPI(BAD_REQUEST, ST400, error_url);
        }
        }
    default:
        {
            // Método no aceptado
            throw new ExcepcionAPI(BAD_REQUEST, ST400, error_url);
            $view->viewPrint($body);
        }
}
?>